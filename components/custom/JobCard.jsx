"use client";
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ExternalLink, Building2, MapPin, Clock, Zap, Briefcase, BookmarkPlus, Check } from "lucide-react";
import { addApplication } from "@/lib/applications";
import { notify } from "@/lib/notify";

function scoreColor(score) {
    if (score >= 75) return "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20";
    if (score >= 50) return "text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20";
    return "text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20";
}

function scoreBorder(score) {
    if (score >= 75) return "border-green-200 dark:border-green-800";
    if (score >= 50) return "border-yellow-200 dark:border-yellow-700";
    return "border-gray-200 dark:border-gray-700";
}

function scoreLabel(score) {
    if (score >= 80) return "Strong Match";
    if (score >= 65) return "Good Match";
    if (score >= 50) return "Partial Match";
    if (score >= 30) return "Weak Match";
    return "Low Match";
}

function formatDate(dateStr) {
    if (!dateStr) return null;
    try {
        const d = new Date(dateStr);
        const now = new Date();
        const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return "Today";
        if (diffDays === 1) return "Yesterday";
        if (diffDays < 7) return `${diffDays}d ago`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
        return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    } catch {
        return null;
    }
}

// `onMarkApplied(job)` replaces the default "add to tracker" action (used by the
// My Sheet page, which also writes the status back to Google Sheets).
export default function JobCard({ job, showScore = true, applied = false, onApplied, onMarkApplied }) {
    const posted = formatDate(job.postedAt);
    const [tracked, setTracked] = useState(applied);
    useEffect(() => {
        if (applied) setTracked(true);
    }, [applied]);

    const handleTrack = () => {
        if (tracked) return;
        if (onMarkApplied) {
            setTracked(true);
            Promise.resolve(onMarkApplied(job)).catch(() => setTracked(false));
            return;
        }
        addApplication({
            jobId: job.id,
            company: job.company,
            role: job.title,
            contactName: "Career Portal",
            contactEmail: "",
            dateApplied: new Date().toISOString().split("T")[0],
            source: job.source ? `Job Board (${job.source})` : "Job Board",
            status: "inprocess",
            notes: job.salary ? `Compensation: ${job.salary}` : "Applied via direct portal",
            jobUrl: job.applyUrl,
        }).catch((e) => {
            setTracked(false);
            notify(`Couldn't save: ${e.message}`, "error");
        });
        setTracked(true);
        notify(`Marked ${job.title} at ${job.company} as applied — it's now in your tracker`, "success");
        onApplied?.(job);
    };

    return (
        <div
            className={`border-2 ${showScore ? (job.score != null ? scoreBorder(job.score) : "border-gray-200 dark:border-gray-700") : "border-gray-200 dark:border-gray-700"} 
            rounded-2xl p-5 bg-white dark:bg-gray-900 hover:shadow-md transition-all space-y-3 flex flex-col justify-between`}
        >
            <div className="space-y-3">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-base leading-tight truncate" title={job.title}>
                            {job.title}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-1 text-sm text-gray-500 dark:text-gray-400">
                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{job.company}</span>
                        </div>
                    </div>

                    {/* Score Badge */}
                    {showScore && job.score != null && (
                        <div className={`shrink-0 flex flex-col items-center px-3 py-1.5 rounded-xl text-xs font-semibold ${scoreColor(job.score)}`}>
                            <span className="text-lg font-bold leading-none">{job.score}</span>
                            <span className="mt-0.5">{scoreLabel(job.score)}</span>
                        </div>
                    )}
                </div>

                {/* Meta Row */}
                <div className="flex flex-wrap gap-2 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {job.location}
                    </span>
                    {job.isRemote && (
                        <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                            <Zap className="h-3 w-3" />
                            Remote
                        </span>
                    )}
                    {job.type && (
                        <span className="flex items-center gap-1">
                            <Briefcase className="h-3 w-3" />
                            {job.type.replace("_", " ")}
                        </span>
                    )}
                    {posted && (
                        <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {posted}
                        </span>
                    )}
                    {job.source && (
                        <span className="ml-auto px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded-full">
                            via {job.source}
                        </span>
                    )}
                </div>

                {/* Salary */}
                {job.salary && (
                    <p className="text-xs text-green-700 dark:text-green-400 font-medium">
                        💰 {job.salary}
                    </p>
                )}

                {/* AI Match Reason */}
                {showScore && job.reason && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic border-l-2 border-primary/40 pl-2">
                        {job.reason}
                    </p>
                )}

                {/* Description snippet */}
                {job.description && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                        {job.description.substring(0, 200)}...
                    </p>
                )}
            </div>

            {/* Actions: Apply + Track */}
            <div className="pt-2 flex items-center gap-2">
                <Button
                    size="sm"
                    className="flex-1 gap-1.5"
                    onClick={() => window.open(job.applyUrl, "_blank", "noopener")}
                    disabled={!job.applyUrl || job.applyUrl === "#"}
                >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Apply Now
                </Button>

                <Button
                    size="sm"
                    variant={tracked ? "default" : "outline"}
                    className={`gap-1.5 text-xs ${tracked ? "bg-green-600 hover:bg-green-700 text-white" : ""}`}
                    onClick={handleTrack}
                    disabled={tracked}
                    title={tracked ? "Already in your Applications tracker" : "Add to tracker and hide from job results"}
                >
                    {tracked ? (
                        <>
                            <Check className="h-3.5 w-3.5" />
                            Applied
                        </>
                    ) : (
                        <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            Mark applied
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
