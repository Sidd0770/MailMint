// Pure helpers for turning the ReachOut Google Sheet into job objects.
// No network or secrets here, so it's easy to unit test.

// Tabs MailMint reads. Matched by prefix, so "Hackathons & New Openings (Dec 7)"
// still matches after the date in its name changes.
export const SHEET_TABS = [
    { key: "openings", match: (t) => /^job openings/i.test(t), label: "Job Openings" },
    { key: "hackathons", match: (t) => /^hackathons/i.test(t), label: "Hackathons & New Openings" },
];
export const APPLIED_TAB = "Applied";

// Header aliases → our field names (first matching header wins).
const COLUMN_ALIASES = {
    company: ["company", "company / organizer", "organizer"],
    title: ["position", "role / event", "role", "event", "title"],
    category: ["category"],
    location: ["location", "location / mode", "mode"],
    type: ["type"],
    link: ["link", "apply link", "url"],
    linkStatus: ["link status", "link status (checked"],
    pay: ["pay (as listed)", "pay / prize", "pay", "prize", "salary"],
    posted: ["posted / experience", "experience"],
    eligibility: ["eligibility"],
    deadline: ["deadline"],
    dates: ["dates / duration"],
    source: ["source"],
    notes: ["notes"],
    status: ["status"],
};

const norm = (s) => String(s || "").trim().toLowerCase();

/** Map header row → { field: columnIndex }. */
export function headerIndex(headers = []) {
    const h = headers.map(norm);
    const out = {};
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
        const i = h.findIndex((x) => aliases.some((a) => x === a || x.startsWith(a)));
        if (i !== -1) out[field] = i;
    }
    return out;
}

/** True when the sheet's Status cell means "already applied / acted on". */
export function isAppliedStatus(status) {
    const s = norm(status);
    if (!s || s === "not applied" || s === "to apply" || s === "todo" || s === "-") return false;
    return true;
}

/** Stable id for a sheet row: its link when there is one, else company + title. */
export function sheetJobId(tabKey, company, title, link) {
    const base = link ? link.trim() : `${norm(company)}|${norm(title)}`;
    let h = 5381;
    for (let i = 0; i < base.length; i++) h = ((h << 5) + h + base.charCodeAt(i)) | 0;
    return `sheet-${tabKey}-${(h >>> 0).toString(36)}`;
}

/** Column number (0-based) → A1 letter(s). */
export function colLetter(i) {
    let s = "";
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
}

/** Quote a tab title for A1 ranges: 'Hackathons & New Openings (Dec 7)'!A1 */
export const quoteTab = (title) => `'${String(title).replace(/'/g, "''")}'`;

/**
 * Rows of one tab (header first) → jobs shaped like the Jobs page expects, plus
 * sheet bookkeeping (tab, row number, status).
 */
export function rowsToJobs(tab, values = []) {
    const [headers = [], ...rows] = values;
    const idx = headerIndex(headers);
    const get = (row, f) => (idx[f] === undefined ? "" : String(row[idx[f]] ?? "").trim());
    const jobs = [];
    rows.forEach((row, i) => {
        const company = get(row, "company");
        const title = get(row, "title");
        if (!company && !title) return; // blank row
        const link = get(row, "link");
        const status = get(row, "status");
        const details = [
            get(row, "category") && `Category: ${get(row, "category")}`,
            get(row, "eligibility") && `Eligibility: ${get(row, "eligibility")}`,
            get(row, "deadline") && `Deadline: ${get(row, "deadline")}`,
            get(row, "dates") && `Dates: ${get(row, "dates")}`,
            get(row, "posted") && `Experience: ${get(row, "posted")}`,
            get(row, "linkStatus") && `Link: ${get(row, "linkStatus")}`,
            get(row, "notes"),
        ].filter(Boolean);
        jobs.push({
            id: sheetJobId(tab.key, company, title, link),
            title: title || "(untitled)",
            company: company || "(unknown)",
            location: get(row, "location") || "—",
            type: get(row, "type"),
            salary: get(row, "pay") && !/^not stated$/i.test(get(row, "pay")) ? get(row, "pay") : "",
            applyUrl: /^https?:\/\//i.test(link) ? link : "#",
            description: details.join(" · "),
            notes: get(row, "notes"),
            deadline: get(row, "deadline"),
            category: get(row, "category"),
            source: tab.label,
            sourceGroup: tab.label,
            sheet: { tab: tab.title, tabKey: tab.key, row: i + 2, status, applied: isAppliedStatus(status) },
        });
    });
    return jobs;
}

/** Pull a spreadsheet id out of a pasted Google Sheets URL (or accept a bare id). */
export function parseSheetId(input) {
    const s = String(input || "").trim();
    const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
    if (m) return m[1];
    return /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : null;
}
