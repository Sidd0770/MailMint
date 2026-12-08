"use client";
// "My Sheet": job openings + hackathons from the user's ReachOut Google Sheet.
// Marking one as applied adds it to the Applications tracker AND writes the
// status back to the sheet (Status column + a row in the "Applied" tab).
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, LoaderCircle, RefreshCw, Search, Sheet as SheetIcon, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import JobCard from "@/components/custom/JobCard";
import { addApplication, getAppliedJobKeys, isJobApplied, useApplications } from "@/lib/applications";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

export default function SheetPage() {
    const [data, setData] = useState(null); // { connected, title, tabs, jobs, sheetUrl }
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState("all");
    const [text, setText] = useState("");
    const [showApplied, setShowApplied] = useState(false);

    const { applications } = useApplications();
    const keys = useMemo(() => getAppliedJobKeys(applications), [applications]);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await apiFetch("/api/sheet"));
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        load();
    }, []);

    const jobs = data?.jobs || [];
    const isApplied = (j) => j.sheet?.applied || isJobApplied(j, keys);
    const appliedCount = jobs.filter(isApplied).length;
    const visible = useMemo(() => {
        const q = text.trim().toLowerCase();
        return jobs.filter(
            (j) =>
                (tab === "all" || j.sheet.tabKey === tab) &&
                (showApplied || !isApplied(j)) &&
                (!q || `${j.title} ${j.company} ${j.location} ${j.description}`.toLowerCase().includes(q))
        );
    }, [jobs, tab, text, showApplied, keys]); // eslint-disable-line react-hooks/exhaustive-deps

    const markApplied = async (job) => {
        try {
            // Sheet first: if Google refuses, nothing is half-done.
            const res = await apiFetch("/api/sheet/status", { method: "POST", body: { jobId: job.id, status: "Applied" } });
            setData((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === job.id ? { ...j, sheet: res.job.sheet } : j)) }));
            if (!isJobApplied(job, keys)) {
                await addApplication({
                    jobId: job.id,
                    company: job.company,
                    role: job.title,
                    contactName: "",
                    contactEmail: "",
                    dateApplied: new Date().toISOString().split("T")[0],
                    source: `ReachOut sheet (${job.source})`,
                    status: "inprocess",
                    notes: [job.salary && `Pay: ${job.salary}`, job.deadline && `Deadline: ${job.deadline}`, job.notes].filter(Boolean).join(" · "),
                    jobUrl: job.applyUrl,
                });
            }
            notify(`Marked ${job.title} at ${job.company} as applied, in MailMint and your sheet`, "success");
        } catch (e) {
            notify(`Couldn't mark as applied: ${e.message}`, "error");
            throw e;
        }
    };

    return (
        <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-24 space-y-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <SheetIcon className="h-7 w-7 text-primary" /> My Sheet
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        Openings and hackathons from {data?.title ? <strong>{data.title}</strong> : "your Google Sheet"}. Marking one as applied
                        updates the sheet and your Applications tracker.
                    </p>
                </div>
                <div className="flex gap-2">
                    {data?.sheetUrl && (
                        <Button variant="outline" size="sm" asChild>
                            <a href={data.sheetUrl} target="_blank" rel="noopener noreferrer" className="gap-1.5">
                                <ExternalLink className="h-3.5 w-3.5" /> Open sheet
                            </a>
                        </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5">
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Sync
                    </Button>
                </div>
            </div>

            {loading && !data && (
                <div className="min-h-[30vh] grid place-items-center">
                    <LoaderCircle className="h-7 w-7 animate-spin text-muted-foreground" />
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-400 flex gap-2">
                    <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /> {error}
                </div>
            )}

            {data && !data.connected && (
                <div className="rounded-2xl border p-8 text-center space-y-3">
                    <p className="font-medium">No sheet connected yet.</p>
                    <p className="text-sm text-muted-foreground">Share your sheet with MailMint and paste its link in Settings.</p>
                    <Button asChild>
                        <Link href="/settings">Go to Settings</Link>
                    </Button>
                </div>
            )}

            {data?.connected && (
                <>
                    <div className="flex gap-2 flex-wrap items-center">
                        {[{ key: "all", label: "All" }, ...(data.tabs || [])].map((t) => {
                            const n = t.key === "all" ? jobs.length : jobs.filter((j) => j.sheet.tabKey === t.key).length;
                            return (
                                <Button key={t.key} size="sm" variant={tab === t.key ? "default" : "outline"} onClick={() => setTab(t.key)}>
                                    {t.label} ({n})
                                </Button>
                            );
                        })}
                        <div className="relative ml-auto w-full sm:w-64">
                            <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                            <Input className="pl-8" placeholder="Filter…" value={text} onChange={(e) => setText(e.target.value)} />
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => setShowApplied((v) => !v)}>
                            {showApplied ? "Hide" : "Show"} {appliedCount} applied
                        </Button>
                    </div>

                    {visible.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-10 text-center">
                            {jobs.length ? "Nothing left here. Everything matching is marked applied." : "The sheet's tabs have no rows yet."}
                        </p>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {visible.map((job) => (
                                <JobCard key={job.id} job={job} showScore={false} applied={isApplied(job)} onMarkApplied={markApplied} />
                            ))}
                        </div>
                    )}
                </>
            )}
        </main>
    );
}
