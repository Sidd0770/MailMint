"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Search,
    Briefcase,
    LoaderCircle,
    Sparkles,
    MapPin,
    Clock,
    Filter,
    ChevronDown,
    ChevronUp,
    BookmarkCheck,
    RefreshCw,
    AlertCircle,
    FileText,
    RotateCcw,
    CheckCircle2,
    TrendingUp,
    Globe,
    EyeOff,
} from "lucide-react";
import { notify } from "@/lib/notify";
import ResumeUploader from "@/components/custom/ResumeUploader";
import JobCard from "@/components/custom/JobCard";
import Pagination from "@/components/custom/Pagination";
import { getAppliedJobKeys, isJobApplied, useApplications } from "@/lib/applications";
import SetupBanner from "@/components/custom/SetupBanner";
import { useMe } from "@/app/provider";
import { apiFetch } from "@/lib/api";

const PAGE_SIZE = 20;

// Posting time in ms; jobs with no usable date sort after dated ones.
const postedTime = (j) => {
    const t = j.postedAt ? new Date(j.postedAt).getTime() : NaN;
    return Number.isFinite(t) ? t : 0;
};

// ── Per-resume score cache (localStorage) ──────────────────────────────────
const SCORE_CACHE_KEY = "mailmint_job_scores_v1";
const SCORE_CACHE_MAX = 1500;

function resumeHash(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
}

function readScoreCache(resumeText) {
    try {
        const all = JSON.parse(localStorage.getItem(SCORE_CACHE_KEY) || "{}");
        return all.resume === resumeHash(resumeText) ? all.scores || {} : {};
    } catch {
        return {};
    }
}

function writeScoreCache(resumeText, scoredJobs) {
    try {
        const hash = resumeHash(resumeText);
        const all = JSON.parse(localStorage.getItem(SCORE_CACHE_KEY) || "{}");
        const scores = all.resume === hash ? all.scores || {} : {}; // new resume → start fresh
        for (const j of scoredJobs) if (j.score != null) scores[j.id] = { score: j.score, reason: j.reason };
        const ids = Object.keys(scores);
        for (const id of ids.slice(0, Math.max(0, ids.length - SCORE_CACHE_MAX))) delete scores[id];
        localStorage.setItem(SCORE_CACHE_KEY, JSON.stringify({ resume: hash, scores }));
    } catch {}
}
const REGION_STORAGE_KEY = "mailmint_job_region";
const REGION_OPTIONS = [
    { value: "india", label: "India + global remote", hint: "On-site/hybrid in India, plus remote roles open worldwide", icon: MapPin },
    { value: "", label: "Anywhere", hint: "All locations", icon: Globe },
];
const RECOMMENDED_ROLES = [
    { label: "Software Engineer Intern", query: "software engineer intern" },
    { label: "Full Stack Developer", query: "full stack developer" },
    { label: "Machine Learning", query: "machine learning" },
    { label: "Backend Engineer", query: "backend engineer" },
    { label: "Frontend / React", query: "frontend react" },
    { label: "Data Scientist", query: "data scientist" },
];


const DATE_OPTIONS = [
    { value: "any", label: "Any time (still open)" },
    { value: "today", label: "Today" },
    { value: "3days", label: "Last 3 days" },
    { value: "week", label: "This week" },
    { value: "month", label: "This month" },
];

const TYPE_OPTIONS = [
    { value: "", label: "Any type" },
    { value: "INTERN", label: "Internship" },
    { value: "FULLTIME", label: "Full-time" },
    { value: "PARTTIME", label: "Part-time" },
    { value: "CONTRACTOR", label: "Contract" },
];

const SCORE_FILTERS = [
    { value: 0, label: "All jobs" },
    { value: 50, label: "50+ (Partial match)" },
    { value: 65, label: "65+ (Good match)" },
    { value: 75, label: "75+ (Strong match)" },
];

export default function JobsPage() {
    // Resume state
    // Resume comes from the user's account (Settings / upload below); "paste" is a one-off override.
    const { me, loading: meLoading, refresh: refreshMe } = useMe();
    const [resumeMode, setResumeMode] = useState("saved"); // "saved" | "paste"
    const [pastedResume, setPastedResume] = useState("");

    // Search filters
    const [query, setQuery] = useState("software engineer intern");
    const [location, setLocation] = useState("");
    // "any" by default: company boards keep internships open for months, so a date
    // window hides most still-open roles. Narrow it in the filters if you want only new posts.
    const [datePosted, setDatePosted] = useState("any");
    const [jobType, setJobType] = useState("INTERN");
    const [region, setRegion] = useState("india"); // remembered in localStorage
    const [showFilters, setShowFilters] = useState(false);

    // Applied jobs (from the Applications tracker) are hidden from results.
    const { applications } = useApplications();
    const appliedKeys = useMemo(() => getAppliedJobKeys(applications), [applications]);
    const [showApplied, setShowApplied] = useState(false);
    const [page, setPage] = useState(1);
    const resultsTopRef = useRef(null);

    // Results
    const [jobs, setJobs] = useState([]);
    const [fetchSource, setFetchSource] = useState("");
    const [hiddenByFilters, setHiddenByFilters] = useState(0);
    const [sourceStats, setSourceStats] = useState([]); // [{ name, count, error? }]
    const [sourceFilter, setSourceFilter] = useState(null);
    const [scoreFilter, setScoreFilter] = useState(0);
    const [sortBy, setSortBy] = useState("recent"); // recent | match

    // Loading states
    const [fetchingJobs, setFetchingJobs] = useState(false);
    const [matchingJobs, setMatchingJobs] = useState(false);
    const [matched, setMatched] = useState(false);

    const hasRunInitialFetch = useRef(false);

    // Active resume text
    const resumeText = (resumeMode === "paste" ? pastedResume : me?.resume?.text) || "";

    const hasResume = resumeText.trim().length > 50;

    // Jobs minus the ones already in the tracker (unless "show applied" is on).
    const appliedCount = useMemo(() => jobs.filter((j) => isJobApplied(j, appliedKeys)).length, [jobs, appliedKeys]);
    const visibleJobs = useMemo(
        () => (showApplied ? jobs : jobs.filter((j) => !isJobApplied(j, appliedKeys))),
        [jobs, appliedKeys, showApplied]
    );

    // Before scores exist, show everything; the chosen threshold applies once ranking finishes.
    const filteredJobs = useMemo(() => {
        const list = visibleJobs.filter(
            (j) => (!matched || (j.score ?? 0) >= scoreFilter) && (!sourceFilter || j.sourceGroup === sourceFilter)
        );
        const byNewest = (a, b) => postedTime(b) - postedTime(a);
        return list.sort(
            sortBy === "match" && matched ? (a, b) => (b.score ?? -1) - (a.score ?? -1) || byNewest(a, b) : byNewest
        );
    }, [visibleJobs, matched, scoreFilter, sourceFilter, sortBy]);
    const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pagedJobs = filteredJobs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    // Back to page 1 whenever the result set changes.
    useEffect(() => {
        setPage(1);
    }, [jobs, scoreFilter, sourceFilter, showApplied, sortBy]);

    const goToPage = (p) => {
        setPage(p);
        resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const changeRegion = (value) => {
        setRegion(value);
        try {
            localStorage.setItem(REGION_STORAGE_KEY, value);
        } catch {}
        handleFetchJobs(undefined, { region: value });
    };

    // ── Fetch jobs from APIs ──────────────────────────────────────────────────
    // `overrides` lets callers pass a value set in the same tick (state isn't updated yet).
    const handleFetchJobs = async (customQuery, overrides = {}) => {
        const searchQuery = customQuery !== undefined ? customQuery : query;
        if (!searchQuery.trim()) return;

        setFetchingJobs(true);
        setJobs([]);
        setMatched(false);

        try {
            const params = new URLSearchParams({
                query: searchQuery,
                location,
                datePosted,
                jobType,
                region: overrides.region ?? region,
            });

            const res = await fetch(`/api/fetch-jobs?${params.toString()}`);
            const data = await res.json();

            if (!res.ok || !data.success) throw new Error(data.error || "Failed to fetch jobs");

            setJobs(data.jobs);
            setFetchSource(data.source);
            setHiddenByFilters(Math.max(0, (data.unfilteredTotal || 0) - data.jobs.length));
            setSourceStats([...(data.sources || [])].sort((a, b) => b.count - a.count));
            setSourceFilter(null);
            notify(
                data.jobs.length
                    ? `Found ${data.jobs.length} jobs`
                    : `No jobs matched your filters${data.unfilteredTotal ? ` (${data.unfilteredTotal} before filtering)` : ""}`,
                data.jobs.length ? "success" : "info"
            );

            // Automatically rank against active resume if available
            // (skip jobs already applied to — no point spending Gemini calls on them).
            if (hasResume && me?.credentials?.gemini && data.jobs.length > 0) {
                const keys = getAppliedJobKeys(applications);
                await matchJobs(data.jobs.filter((j) => !isJobApplied(j, keys)), resumeText);
            }
        } catch (err) {
            notify("❌ " + err.message);
        } finally {
            setFetchingJobs(false);
        }
    };

    // ── Match jobs against resume using Gemini ────────────────────────────────
    // Scores are cached per resume in localStorage, so a job is only ever sent to
    // Gemini once per resume. That matters: free keys get ~20 requests/day/model.
    const matchJobs = async (jobList, textToMatch) => {
        const text = (textToMatch || resumeText).substring(0, 3200);
        const cache = readScoreCache(text);
        const cached = jobList.filter((j) => cache[j.id]).map((j) => ({ ...j, ...cache[j.id] }));
        const toScore = jobList.filter((j) => !cache[j.id]);

        const applyScores = (scored) => {
            const byId = new Map(scored.map((j) => [j.id, j]));
            setJobs((prev) =>
                prev.map((j) => byId.get(j.id) || j)
            );
            setMatched(true);
        };

        if (toScore.length === 0) {
            applyScores(cached);
            return;
        }

        setMatchingJobs(true);
        try {
            const res = await fetch("/api/match-jobs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ resumeText: text, jobs: toScore }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.error || "Matching failed");

            if (data.needsKey) {
                if (cached.length) applyScores(cached);
                notify("Add your Gemini API key in Settings to AI-rank jobs against your resume", "info");
                return;
            }
            writeScoreCache(text, data.scoredJobs);
            applyScores([...cached, ...data.scoredJobs]);
            notify(
                `AI ranked ${data.scoredJobs.filter((j) => j.score != null).length} new jobs${cached.length ? ` (${cached.length} from cache)` : ""}`,
                "success"
            );
        } catch (err) {
            console.warn("Matching failed:", err.message);
            if (cached.length) applyScores(cached);
            notify(`AI ranking failed: ${err.message}`, "error");
        } finally {
            setMatchingJobs(false);
        }
    };

    // ── Quick Select Recommended Role ─────────────────────────────────────────
    const handleSelectRole = (roleQuery) => {
        setQuery(roleQuery);
        handleFetchJobs(roleQuery);
    };

    // ── Initial Auto-Population on Mount ──────────────────────────────────────
    // Wait for the profile so the first search can be AI-ranked against the saved resume.
    useEffect(() => {
        if (!meLoading && !hasRunInitialFetch.current) {
            hasRunInitialFetch.current = true;
            let savedRegion = "india";
            try {
                const stored = localStorage.getItem(REGION_STORAGE_KEY);
                if (stored === "" || stored === "india") savedRegion = stored;
            } catch {}
            setRegion(savedRegion);
            handleFetchJobs("software engineer intern", { region: savedRegion });
        }
    }, [meLoading]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="px-4 sm:px-6 pt-10 pb-24">
            {/* Page Title */}
            <div className="text-center mb-8">
                <h1 className="text-3xl font-bold flex items-center justify-center gap-3">
                    <Briefcase className="h-8 w-8 text-primary" />
                    Job Tracker &amp; Matcher
                </h1>
                <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm max-w-xl mx-auto">
                    Live job listings matched against your resume by AI. Track which roles fit you best and apply early.
                </p>
            </div>

            <div className="max-w-5xl mx-auto space-y-6">
                <SetupBanner needs={["resume", "gemini"]} />

                {/* ── Top section: Resume Card + Search Controls ────────────── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

                    {/* Resume Panel */}
                    <div className="bg-white dark:bg-gray-900 border rounded-2xl p-5 shadow-sm space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <h2 className="font-semibold text-sm flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-primary" />
                                Active Resume for Matching
                            </h2>
                            <div className="flex gap-1 text-xs">
                                {[
                                    { id: "saved", label: "My resume" },
                                    { id: "paste", label: "Paste text" },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        onClick={() => setResumeMode(m.id)}
                                        className={`px-2.5 py-1 rounded-lg transition-colors font-medium ${
                                            resumeMode === m.id
                                                ? "bg-primary text-white shadow-sm"
                                                : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {resumeMode === "saved" && (
                            <ResumeUploader
                                hideTitle
                                resumeData={me?.resume}
                                onResumeExtracted={async (data) => {
                                    await refreshMe();
                                    notify(`Saved ${data.fileName} to your account`, "success");
                                    if (jobs.length) matchJobs(jobs, data.text);
                                }}
                            />
                        )}

                        {resumeMode === "paste" && (
                            <div className="space-y-2">
                                <Textarea
                                    value={pastedResume}
                                    onChange={(e) => setPastedResume(e.target.value)}
                                    placeholder="Paste resume text to rank against (not saved)…"
                                    rows={8}
                                    className="text-xs font-mono"
                                />
                                <p className="text-xs text-gray-400">{pastedResume.length} characters • used for this session only</p>
                            </div>
                        )}
                    </div>

                    {/* Search Panel */}
                    <div className="bg-white dark:bg-gray-900 border rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                            <h2 className="font-semibold text-sm flex items-center gap-2">
                                <Search className="h-4 w-4 text-primary" />
                                Search Jobs &amp; Roles
                            </h2>

                            {/* Query */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500">Role / Keywords</label>
                                <Input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="e.g. software engineer intern, full stack developer"
                                    onKeyDown={(e) => e.key === "Enter" && handleFetchJobs()}
                                />
                            </div>

                            {/* Region */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                                    <Globe className="h-3 w-3" /> Where
                                </label>
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted" role="radiogroup" aria-label="Job region">
                                    {REGION_OPTIONS.map(({ value, label, hint, icon: Icon }) => (
                                        <button
                                            key={value || "any"}
                                            type="button"
                                            role="radio"
                                            aria-checked={region === value}
                                            title={hint}
                                            disabled={fetchingJobs}
                                            onClick={() => region !== value && changeRegion(value)}
                                            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                                                region === value
                                                    ? "bg-background shadow-sm text-foreground"
                                                    : "text-muted-foreground hover:text-foreground"
                                            }`}
                                        >
                                            <Icon className="h-3.5 w-3.5" />
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                <p className="text-[11px] text-muted-foreground">
                                    {REGION_OPTIONS.find((o) => o.value === region)?.hint}
                                </p>
                            </div>

                            {/* Location */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                                    <MapPin className="h-3 w-3" /> City / location (optional)
                                </label>
                                <Input
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder={region === "india" ? "e.g. Bengaluru, Hyderabad, Gurugram" : "e.g. London, Berlin, Remote"}
                                    onKeyDown={(e) => e.key === "Enter" && handleFetchJobs()}
                                />
                            </div>

                            {/* Suggested Roles based on Resume */}
                            <div className="space-y-1.5 pt-1">
                                <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                                    <TrendingUp className="h-3 w-3 text-primary" />
                                    Recommended for your profile:
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {RECOMMENDED_ROLES.map((r) => (
                                        <button
                                            key={r.query}
                                            onClick={() => handleSelectRole(r.query)}
                                            className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                                                query.toLowerCase() === r.query.toLowerCase()
                                                    ? "bg-primary text-white border-primary shadow-sm"
                                                    : "bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-primary/50"
                                            }`}
                                        >
                                            {r.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Advanced Filters toggle */}
                            <button
                                onClick={() => setShowFilters((v) => !v)}
                                className="flex items-center gap-1 text-xs text-primary hover:underline pt-1"
                            >
                                <Filter className="h-3 w-3" />
                                Advanced filters
                                {showFilters ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            </button>

                            {showFilters && (
                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-gray-500 flex items-center gap-1">
                                            <Clock className="h-3 w-3" /> Posted
                                        </label>
                                        <select
                                            value={datePosted}
                                            onChange={(e) => setDatePosted(e.target.value)}
                                            className="w-full text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-2"
                                        >
                                            {DATE_OPTIONS.map((o) => (
                                                <option key={o.value} value={o.value}>{o.label}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-gray-500">Type</label>
                                        <select
                                            value={jobType}
                                            onChange={(e) => setJobType(e.target.value)}
                                            className="w-full text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-2"
                                        >
                                            {TYPE_OPTIONS.map((o) => (
                                                <option key={o.value} value={o.value}>{o.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="pt-3">
                            <Button
                                className="w-full gap-2"
                                onClick={() => handleFetchJobs()}
                                disabled={fetchingJobs || matchingJobs || !query.trim()}
                            >
                                {fetchingJobs ? (
                                    <><LoaderCircle className="h-4 w-4 animate-spin" /> Fetching jobs...</>
                                ) : matchingJobs ? (
                                    <><LoaderCircle className="h-4 w-4 animate-spin" /> AI ranking for your profile...</>
                                ) : (
                                    <><Search className="h-4 w-4" /> Find Matching Jobs</>
                                )}
                            </Button>
                            <p className="text-[11px] text-gray-400 text-center mt-2">
                                Polling direct ATS APIs: Greenhouse, Lever, Ashby, SmartRecruiters + Remotive &amp; Arbeitnow
                            </p>
                        </div>
                    </div>
                </div>

                {/* ── Results Section ───────────────────────────────────────── */}
                {jobs.length > 0 && (
                    <div className="space-y-4">
                        {/* Results header */}
                        <div className="flex items-center justify-between flex-wrap gap-3">
                            <div>
                                <h2 className="font-semibold flex items-center gap-2">
                                    {matched && <BookmarkCheck className="h-4 w-4 text-green-500" />}
                                    {filteredJobs.length} job{filteredJobs.length !== 1 ? "s" : ""}
                                    {matched ? " (AI-ranked against your resume)" : " found"}
                                </h2>
                                <p className="text-xs text-gray-400 mt-0.5">
                                    {query}{location ? ` in ${location}` : ""} · from{" "}
                                    {sourceStats.filter((s) => s.count > 0).length || "no"} source
                                    {sourceStats.filter((s) => s.count > 0).length === 1 ? "" : "s"}
                                </p>
                                {hiddenByFilters > 0 && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {hiddenByFilters} more listing{hiddenByFilters !== 1 ? "s" : ""} hidden by your
                                        type / date / location filters.{" "}
                                        <button
                                            type="button"
                                            onClick={() => setShowFilters(true)}
                                            className="text-primary underline underline-offset-2 hover:no-underline"
                                        >
                                            Adjust filters
                                        </button>
                                    </p>
                                )}
                            </div>

                            {/* Per-source breakdown — click to show only that source */}
                            {sourceStats.length > 0 && (
                                <div className="w-full flex flex-wrap gap-1.5 order-last" aria-label="Filter by source">
                                    <button
                                        type="button"
                                        onClick={() => setSourceFilter(null)}
                                        className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                                            !sourceFilter ? "bg-primary text-white border-primary" : "hover:bg-muted"
                                        }`}
                                    >
                                        All sources · {visibleJobs.length}
                                    </button>
                                    {sourceStats.map((s) => (
                                        <button
                                            key={s.name}
                                            type="button"
                                            disabled={s.count === 0}
                                            onClick={() => setSourceFilter(sourceFilter === s.name ? null : s.name)}
                                            title={s.error ? `Failed: ${s.error}` : s.count === 0 ? "No matches for this search" : `Show only ${s.name}`}
                                            className={`text-xs px-2.5 py-1 rounded-full border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                                sourceFilter === s.name
                                                    ? "bg-primary text-white border-primary"
                                                    : s.error
                                                        ? "border-red-300 text-red-600 dark:border-red-800 dark:text-red-400"
                                                        : "hover:bg-muted"
                                            }`}
                                        >
                                            {s.name} · {s.error ? "error" : visibleJobs.filter((j) => j.sourceGroup === s.name).length}
                                        </button>
                                    ))}
                                    {appliedCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowApplied((v) => !v)}
                                            className="ml-auto text-xs px-2.5 py-1 rounded-full border inline-flex items-center gap-1 hover:bg-muted"
                                            title="Jobs you've marked applied (or tracked) are hidden"
                                        >
                                            <EyeOff className="h-3 w-3" />
                                            {showApplied ? "Hide" : "Show"} {appliedCount} applied
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className="flex items-center gap-2">
                                {/* Sort: newest first by default; best match once AI scores exist */}
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    aria-label="Sort jobs"
                                    className="text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1.5"
                                >
                                    <option value="recent">Most recent</option>
                                    <option value="match" disabled={!matched}>
                                        Best match{matched ? "" : " (run AI Match)"}
                                    </option>
                                </select>

                                {/* Score filter — always visible; disabled only until scores exist */}
                                {(matched || matchingJobs) && (
                                    <select
                                        value={scoreFilter}
                                        onChange={(e) => setScoreFilter(Number(e.target.value))}
                                        title={!matched ? "Applies as soon as AI ranking finishes" : "Filter by match score"}
                                        aria-label="Filter by match score"
                                        className="text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1.5 disabled:opacity-50"
                                    >
                                        {SCORE_FILTERS.map((o) => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </select>
                                )}

                                {/* Re-match button */}
                                {hasResume && !matched && !matchingJobs && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="gap-1.5 text-xs"
                                        onClick={() => matchJobs(jobs)}
                                    >
                                        <Sparkles className="h-3.5 w-3.5" />
                                        AI Match
                                    </Button>
                                )}

                                <Button
                                    size="sm"
                                    variant="ghost"
                                    className="gap-1.5 text-xs"
                                    onClick={() => handleFetchJobs()}
                                    disabled={fetchingJobs || matchingJobs}
                                >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Refresh
                                </Button>
                            </div>
                        </div>

                        {/* AI Matching progress */}
                        {matchingJobs && (
                            <div className="flex items-center gap-3 p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl text-sm text-purple-700 dark:text-purple-300">
                                <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                                Gemini is analyzing your resume and scoring each listing for relevance...
                            </div>
                        )}

                        {/* Job Cards Grid — 20 per page */}
                        <div ref={resultsTopRef} className="scroll-mt-24" />
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {pagedJobs.map((job) => (
                                <JobCard
                                    key={job.id}
                                    job={job}
                                    showScore={matched}
                                    applied={isJobApplied(job, appliedKeys)}
                                />
                            ))}
                        </div>

                        <Pagination
                            page={currentPage}
                            totalItems={filteredJobs.length}
                            pageSize={PAGE_SIZE}
                            onPageChange={goToPage}
                        />

                        {filteredJobs.length === 0 && (
                            <div className="text-center py-12 text-gray-400">
                                <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                <p>
                                    {visibleJobs.length === 0 && appliedCount > 0
                                        ? "You've applied to every job in these results."
                                        : "No jobs match the selected filters."}
                                </p>
                                <button
                                    onClick={() => {
                                        setScoreFilter(0);
                                        setSourceFilter(null);
                                    }}
                                    className="mt-2 text-primary text-sm underline"
                                >
                                    Clear score & source filters
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Empty state */}
                {jobs.length === 0 && !fetchingJobs && (
                    <div className="text-center py-16 text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl">
                        <Search className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="font-medium">No jobs loaded yet</p>
                        <Button
                            size="sm"
                            className="mt-3 gap-1.5"
                            onClick={() => handleFetchJobs("software engineer intern")}
                        >
                            <Search className="h-3.5 w-3.5" />
                            Load Software Engineer Intern Roles
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
