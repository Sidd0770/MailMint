// Google Sheets access through a service account (no extra npm packages).
//
// Setup: create a service account in Google Cloud, enable the Sheets API, put its
// email + private key in GOOGLE_SHEETS_SERVICE_ACCOUNT_EMAIL / GOOGLE_SHEETS_SERVICE_ACCOUNT_PRIVATE_KEY,
// and share your sheet with that email as an Editor. Nothing else can reach the sheet.
import "server-only";
import { createSign } from "node:crypto";
import { HttpError } from "@/lib/auth";
import { APPLIED_TAB, SHEET_TABS, colLetter, headerIndex, quoteTab, rowsToJobs, sheetJobId } from "@/lib/sheets/parse";

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://sheets.googleapis.com/v4/spreadsheets";

export function serviceAccountEmail() {
    return process.env.GOOGLE_SHEETS_SERVICE_ACCOUNT_EMAIL || null;
}

function privateKey() {
    // Env files usually hold the key on one line with literal "\n".
    return (process.env.GOOGLE_SHEETS_SERVICE_ACCOUNT_PRIVATE_KEY || "").replace(/\\n/g, "\n");
}

export const sheetsConfigured = () => Boolean(serviceAccountEmail() && privateKey().includes("PRIVATE KEY"));

const b64url = (buf) => Buffer.from(buf).toString("base64url");

let cached = { token: null, exp: 0 };

async function accessToken() {
    if (!sheetsConfigured()) {
        throw new HttpError(503, "Google Sheets isn't set up on the server (GOOGLE_SHEETS_SERVICE_ACCOUNT_* env vars).", "SHEETS_NOT_CONFIGURED");
    }
    const now = Math.floor(Date.now() / 1000);
    if (cached.token && cached.exp - 60 > now) return cached.token;

    const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = b64url(JSON.stringify({ iss: serviceAccountEmail(), scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
    const signer = createSign("RSA-SHA256");
    signer.update(`${header}.${claims}`);
    const jwt = `${header}.${claims}.${b64url(signer.sign(privateKey()))}`;

    const res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
        console.error("[sheets] token error", data);
        throw new HttpError(502, "Google rejected the service account credentials.", "SHEETS_AUTH");
    }
    cached = { token: data.access_token, exp: now + (data.expires_in || 3600) };
    return cached.token;
}

async function call(path, { method = "GET", body } = {}) {
    const res = await fetch(`${API}/${path}`, {
        method,
        headers: { Authorization: `Bearer ${await accessToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data?.error?.message || "";
        const reasons = JSON.stringify(data?.error?.details || []);
        console.error("[sheets] API error", res.status, msg);
        // A 403 also happens when the Sheets API is switched off in the service account's
        // Google Cloud project, which looks like a sharing problem but isn't.
        if (res.status === 403 && /SERVICE_DISABLED|has not been used|is disabled|ACCESS_TOKEN_SCOPE/i.test(msg + reasons)) {
            const project = (serviceAccountEmail() || "").split("@")[1]?.split(".")[0];
            throw new HttpError(
                400,
                `The Google Sheets API is turned off for the "${project}" Google Cloud project. Enable it at https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=${project}, wait a minute, then try again.`,
                "SHEETS_API_DISABLED"
            );
        }
        if (res.status === 403 || res.status === 404) {
            throw new HttpError(
                400,
                `MailMint can't open this sheet (Google said: ${msg || res.status}). Check it's shared with ${serviceAccountEmail()} as an Editor.`,
                "SHEET_NO_ACCESS"
            );
        }
        throw new HttpError(502, msg || "Google Sheets request failed.");
    }
    return data;
}

/** Sheet title + tab titles; also proves the service account has access. */
export async function sheetInfo(sheetId) {
    const d = await call(`${encodeURIComponent(sheetId)}?fields=properties.title,sheets.properties.title`);
    return { title: d.properties?.title || "", tabs: (d.sheets || []).map((s) => s.properties.title) };
}

/** Tabs we read (resolved to their current titles). */
function resolveTabs(titles) {
    return SHEET_TABS.map((t) => ({ ...t, title: titles.find(t.match) })).filter((t) => t.title);
}

/** All job rows from the Job Openings + Hackathons tabs. */
export async function readSheetJobs(sheetId) {
    const info = await sheetInfo(sheetId);
    const tabs = resolveTabs(info.tabs);
    if (!tabs.length) return { title: info.title, tabs: [], jobs: [] };
    const qs = tabs.map((t) => `ranges=${encodeURIComponent(`${quoteTab(t.title)}!A1:Z1000`)}`).join("&");
    const d = await call(`${encodeURIComponent(sheetId)}/values:batchGet?${qs}`);
    const jobs = tabs.flatMap((t, i) => rowsToJobs(t, d.valueRanges?.[i]?.values || []));
    return { title: info.title, tabs: tabs.map((t) => ({ key: t.key, title: t.title, label: t.label })), jobs };
}

/**
 * Write a status back to the sheet for the job with this id: sets the row's
 * Status cell and (when marking applied) appends a row to the "Applied" tab.
 * Rows are found again by id at write time, so sorting the sheet is safe.
 */
export async function writeJobStatus(sheetId, jobId, { status = "Applied", logToAppliedTab = true, remarks = "" } = {}) {
    const { jobs, tabs } = await readSheetJobs(sheetId);
    const job = jobs.find((j) => j.id === jobId);
    if (!job) throw new HttpError(404, "That row is no longer in the sheet. Refresh and try again.", "SHEET_ROW_GONE");

    // Status column for that tab (add a header if the tab has none).
    const tabTitle = job.sheet.tab;
    const head = await call(`${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${quoteTab(tabTitle)}!1:1`)}`);
    const headers = head.values?.[0] || [];
    let col = headerIndex(headers).status;
    if (col === undefined) {
        col = headers.length;
        await put(sheetId, `${quoteTab(tabTitle)}!${colLetter(col)}1`, [["Status"]]);
    }
    await put(sheetId, `${quoteTab(tabTitle)}!${colLetter(col)}${job.sheet.row}`, [[status]]);

    if (logToAppliedTab && tabs.length) {
        const info = await sheetInfo(sheetId);
        if (info.tabs.includes(APPLIED_TAB)) {
            const existing = await call(`${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${quoteTab(APPLIED_TAB)}!A2:C1000`)}`);
            const today = new Date().toISOString().split("T")[0];
            const at = (existing.values || []).findIndex((r) => sheetJobId(job.sheet.tabKey, r[0], r[1], r[2]) === job.id);
            if (at !== -1) {
                // Already logged: just update its Process cell (column D).
                await put(sheetId, `${quoteTab(APPLIED_TAB)}!D${at + 2}`, [[`${status} (${today})`]]);
            } else {
                await call(
                    `${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${quoteTab(APPLIED_TAB)}!A:E`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
                    {
                        method: "POST",
                        body: { values: [[job.company, job.title, job.applyUrl === "#" ? "" : job.applyUrl, `${status} (${today})`, remarks || "Added from MailMint"]] },
                    }
                );
            }
        }
    }
    return { ...job, sheet: { ...job.sheet, status, applied: true } };
}

function put(sheetId, range, values) {
    return call(`${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
        method: "PUT",
        body: { values },
    });
}
