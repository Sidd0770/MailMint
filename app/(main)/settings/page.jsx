"use client";
import React, { useEffect, useState } from "react";
import { Briefcase, KeyRound, Mail, FileText, ShieldCheck, CheckCircle2, LoaderCircle, Trash2, ExternalLink, User, Upload, FileSpreadsheet, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ResumeUploader from "@/components/custom/ResumeUploader";
import { useMe, useUserDetail } from "@/app/provider";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

function Section({ icon: Icon, title, status, children }) {
    return (
        <section className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="font-semibold flex items-center gap-2">
                    <Icon className="h-4 w-4 text-primary" /> {title}
                </h2>
                {status}
            </div>
            <div className="mt-4 space-y-3">{children}</div>
        </section>
    );
}

const Connected = ({ text = "Connected" }) => (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 dark:bg-green-950/40 px-2.5 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
        <CheckCircle2 className="h-3.5 w-3.5" /> {text}
    </span>
);
const NotSet = () => (
    <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        Not set
    </span>
);

export default function SettingsPage() {
    const { me, loading, refresh } = useMe();
    const { setUserDetail } = useUserDetail();
    const [geminiKey, setGeminiKey] = useState("");
    const [rapidKey, setRapidKey] = useState("");
    const [gmail, setGmail] = useState({ address: "", appPassword: "" });
    const [busy, setBusy] = useState(null); // "gemini" | "gmail" | "remove-…"
    const [legacyApps, setLegacyApps] = useState([]);
    const [sheetUrl, setSheetUrl] = useState("");
    const [sheetCfg, setSheetCfg] = useState(null); // { configured, serviceAccount }

    useEffect(() => {
        apiFetch("/api/sheet/config").then(setSheetCfg).catch(() => setSheetCfg({ configured: false }));
    }, []);

    useEffect(() => {
        if (me?.email && !gmail.address) setGmail((g) => ({ ...g, address: me.credentials?.gmailAddress || me.email }));
    }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

    // Offer to import the tracker from the old browser-only version.
    useEffect(() => {
        try {
            const old = JSON.parse(localStorage.getItem("mailmint_job_applications") || "[]");
            if (Array.isArray(old) && old.length) setLegacyApps(old);
        } catch {}
    }, []);

    const run = async (key, fn, success) => {
        setBusy(key);
        try {
            const res = await fn();
            notify(res?.warning || success, res?.warning ? "info" : "success");
            await refresh();
            return true;
        } catch (e) {
            notify(e.message, "error");
            return false;
        } finally {
            setBusy(null);
        }
    };

    const saveGemini = async () => {
        const ok = await run(
            "gemini",
            () => apiFetch("/api/credentials", { method: "PUT", body: { type: "gemini", apiKey: geminiKey } }),
            "Gemini key verified and saved"
        );
        if (ok) setGeminiKey("");
    };
    const saveRapid = async () => {
        const ok = await run(
            "rapidapi",
            () => apiFetch("/api/credentials", { method: "PUT", body: { type: "rapidapi", apiKey: rapidKey } }),
            "JSearch key verified and saved"
        );
        if (ok) setRapidKey("");
    };
    const saveGmail = async () => {
        const ok = await run(
            "gmail",
            () => apiFetch("/api/credentials", { method: "PUT", body: { type: "gmail", ...gmail } }),
            "Gmail connected"
        );
        if (ok) setGmail((g) => ({ ...g, appPassword: "" }));
    };
    const saveSheetLink = async () => {
        const ok = await run(
            "sheet",
            () => apiFetch("/api/credentials", { method: "PUT", body: { type: "sheet", url: sheetUrl } }),
            "Sheet connected"
        );
        if (ok) setSheetUrl("");
    };
    const remove = (type) =>
        run(`remove-${type}`, () => apiFetch(`/api/credentials?type=${type}`, { method: "DELETE" }), "Removed");

    const importLegacy = () =>
        run(
            "import",
            async () => {
                const res = await apiFetch("/api/applications/import", { method: "POST", body: { items: legacyApps } });
                localStorage.removeItem("mailmint_job_applications");
                setLegacyApps([]);
                return res;
            },
            `Imported ${legacyApps.length} applications into your account`
        );

    if (loading || !me) {
        return (
            <div className="min-h-[50vh] grid place-items-center">
                <LoaderCircle className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const c = me.credentials || {};

    return (
        <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-10 pb-24 space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
                <p className="text-muted-foreground mt-1">Set these up once. They’re saved to your Google account and reused every time you sign in.</p>
            </div>

            <Section icon={User} title="Account" status={<Connected text="Signed in with Google" />}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-sm">
                        <p className="font-medium">{me.name}</p>
                        <p className="text-muted-foreground">{me.email}</p>
                    </div>
                    <Button variant="outline" onClick={() => setUserDetail(null)}>Sign out</Button>
                </div>
            </Section>

            <Section icon={KeyRound} title="Gemini API key" status={c.gemini ? <Connected text={`Saved ${c.geminiKeyHint || ""}`} /> : <NotSet />}>
                <p className="text-sm text-muted-foreground">
                    Powers job ranking, outreach emails and template generation. AI usage is billed to your own Google account.{" "}
                    <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 underline underline-offset-2">
                        Get a free key <ExternalLink className="h-3 w-3" />
                    </a>
                </p>
                <div className="flex gap-2 flex-col sm:flex-row">
                    <Input
                        type="password"
                        autoComplete="off"
                        placeholder={c.gemini ? "Paste a new key to replace the saved one" : "AIza…"}
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        aria-label="Gemini API key"
                    />
                    <Button onClick={saveGemini} disabled={geminiKey.trim().length < 20 || busy === "gemini"}>
                        {busy === "gemini" && <LoaderCircle className="h-4 w-4 animate-spin" />} Verify & save
                    </Button>
                    {c.gemini && (
                        <Button variant="ghost" onClick={() => remove("gemini")} disabled={busy === "remove-gemini"} aria-label="Remove Gemini key">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </Section>

            <Section
                icon={Briefcase}
                title="JSearch API key (optional)"
                status={c.rapidapi ? <Connected text={`Saved ${c.rapidApiKeyHint || ""}`} /> : <NotSet />}
            >
                <p className="text-sm text-muted-foreground">
                    Adds LinkedIn, Indeed, Glassdoor and other listings from Google Jobs to your job search. Open{" "}
                    <a href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch" target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 underline underline-offset-2">
                        JSearch on RapidAPI <ExternalLink className="h-3 w-3" />
                    </a>
                    , subscribe to the free Basic plan, then copy the <code>X-RapidAPI-Key</code> shown there. Requests count against your own RapidAPI quota.
                </p>
                <div className="flex gap-2 flex-col sm:flex-row">
                    <Input
                        type="password"
                        autoComplete="off"
                        placeholder={c.rapidapi ? "Paste a new key to replace the saved one" : "Your X-RapidAPI-Key"}
                        value={rapidKey}
                        onChange={(e) => setRapidKey(e.target.value)}
                        aria-label="RapidAPI key"
                    />
                    <Button onClick={saveRapid} disabled={rapidKey.trim().length < 30 || busy === "rapidapi"}>
                        {busy === "rapidapi" && <LoaderCircle className="h-4 w-4 animate-spin" />} Verify & save
                    </Button>
                    {c.rapidapi && (
                        <Button variant="ghost" onClick={() => remove("rapidapi")} disabled={busy === "remove-rapidapi"} aria-label="Remove RapidAPI key">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </Section>

            <Section
                icon={FileSpreadsheet}
                title="Job tracker Google Sheet (optional)"
                status={c.sheet ? <Connected text={c.sheetTitle || "Connected"} /> : <NotSet />}
            >
                <p className="text-sm text-muted-foreground">
                    Shows the rows of your <em>Job Openings</em> and <em>Hackathons</em> tabs on the My Sheet page. When you mark one as applied,
                    MailMint writes “Applied” in its Status column and adds it to your <em>Applied</em> tab.
                </p>
                {sheetCfg && !sheetCfg.configured ? (
                    <p className="text-sm text-amber-700 dark:text-amber-400">
                        The server isn&apos;t set up for Google Sheets yet: add <code>GOOGLE_SHEETS_SERVICE_ACCOUNT_EMAIL</code> and{" "}
                        <code>GOOGLE_SHEETS_SERVICE_ACCOUNT_PRIVATE_KEY</code> to the environment (see README).
                    </p>
                ) : (
                    sheetCfg?.serviceAccount && (
                        <p className="text-sm">
                            1. In your sheet, click <strong>Share</strong> and add this email as an <strong>Editor</strong>:{" "}
                            <button
                                type="button"
                                className="inline-flex items-center gap-1 font-mono text-xs rounded bg-muted px-1.5 py-0.5 hover:bg-muted/70"
                                onClick={() => navigator.clipboard?.writeText(sheetCfg.serviceAccount).then(() => notify("Copied", "success"))}
                                title="Copy"
                            >
                                {sheetCfg.serviceAccount} <Copy className="h-3 w-3" />
                            </button>
                            <br />
                            2. Paste the sheet link below.
                        </p>
                    )
                )}
                <div className="flex gap-2 flex-col sm:flex-row">
                    <Input
                        placeholder={c.sheet ? "Paste a different sheet link to replace it" : "https://docs.google.com/spreadsheets/d/…/edit"}
                        value={sheetUrl}
                        onChange={(e) => setSheetUrl(e.target.value)}
                        aria-label="Google Sheet link"
                    />
                    <Button onClick={saveSheetLink} disabled={sheetUrl.trim().length < 20 || busy === "sheet" || sheetCfg?.configured === false}>
                        {busy === "sheet" && <LoaderCircle className="h-4 w-4 animate-spin" />} Verify & save
                    </Button>
                    {c.sheet && (
                        <Button variant="ghost" onClick={() => remove("sheet")} disabled={busy === "remove-sheet"} aria-label="Disconnect sheet">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </Section>

            <Section icon={Mail} title="Gmail for sending" status={c.gmail ? <Connected text={c.gmailAddress} /> : <NotSet />}>
                <p className="text-sm text-muted-foreground">
                    Outreach emails are sent from your own Gmail. Turn on 2-Step Verification, then create an{" "}
                    <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 underline underline-offset-2">
                        App Password <ExternalLink className="h-3 w-3" />
                    </a>{" "}
                    (16 letters). Your normal Gmail password won’t work and is never needed.
                </p>
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input
                        type="email"
                        placeholder="you@gmail.com"
                        value={gmail.address}
                        onChange={(e) => setGmail((g) => ({ ...g, address: e.target.value }))}
                        aria-label="Gmail address"
                    />
                    <Input
                        type="password"
                        autoComplete="off"
                        placeholder={c.gmail ? "New App Password to replace" : "abcd efgh ijkl mnop"}
                        value={gmail.appPassword}
                        onChange={(e) => setGmail((g) => ({ ...g, appPassword: e.target.value }))}
                        aria-label="Gmail App Password"
                    />
                    <Button onClick={saveGmail} disabled={!gmail.address || gmail.appPassword.replace(/\s/g, "").length < 16 || busy === "gmail"}>
                        {busy === "gmail" && <LoaderCircle className="h-4 w-4 animate-spin" />} Test & save
                    </Button>
                </div>
                {c.gmail && (
                    <Button variant="ghost" size="sm" className="text-red-600" onClick={() => remove("gmail")} disabled={busy === "remove-gmail"}>
                        <Trash2 className="h-3.5 w-3.5" /> Disconnect Gmail
                    </Button>
                )}
            </Section>

            <Section icon={FileText} title="Resume" status={me.resume ? <Connected text={me.resume.fileName} /> : <NotSet />}>
                <p className="text-sm text-muted-foreground">Used for AI job matching and attached to outreach emails. Upload a new PDF anytime to replace it.</p>
                <ResumeUploader resumeData={me.resume} onResumeExtracted={() => refresh()} hideTitle />
            </Section>

            {legacyApps.length > 0 && (
                <Section icon={Upload} title="Import old tracker data">
                    <p className="text-sm text-muted-foreground">
                        This browser has {legacyApps.length} applications from the old single-user version. Import them into your account?
                    </p>
                    <Button onClick={importLegacy} disabled={busy === "import"}>
                        {busy === "import" && <LoaderCircle className="h-4 w-4 animate-spin" />} Import {legacyApps.length} applications
                    </Button>
                </Section>
            )}

            <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Your API keys and App Password are encrypted with AES-256-GCM before they’re stored, decrypted only on the server at the moment
                they’re used, and never sent back to your browser. Removing them deletes them immediately.
            </p>
        </main>
    );
}
