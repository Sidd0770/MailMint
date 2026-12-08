"use client";
// Application tracker, stored per user on the server (/api/applications → Convex).
// A tiny shared store: every component using useApplications() sees the same
// list, and mutations update it optimistically before the server confirms.
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

let cache = null; // array | null
let inflight = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache));

export async function loadApplications({ force = false } = {}) {
    if (cache && !force) return cache;
    if (!inflight) {
        inflight = apiFetch("/api/applications")
            .then((d) => {
                cache = d.applications || [];
                emit();
                return cache;
            })
            .finally(() => {
                inflight = null;
            });
    }
    return inflight;
}

/** { applications, loading, error, reload } */
export function useApplications() {
    const [apps, setApps] = useState(cache);
    const [error, setError] = useState(null);

    useEffect(() => {
        listeners.add(setApps);
        loadApplications().catch(setError);
        return () => listeners.delete(setApps);
    }, []);

    return {
        applications: apps || [],
        loading: apps === null && !error,
        error,
        reload: () => loadApplications({ force: true }).catch(setError),
    };
}

export async function addApplication(appData) {
    const temp = { id: `temp-${Date.now()}`, status: "inprocess", dateApplied: new Date().toISOString().split("T")[0], ...appData };
    if (cache) {
        cache = [temp, ...cache];
        emit();
    }
    try {
        await apiFetch("/api/applications", { method: "POST", body: appData });
    } finally {
        // Re-sync: the server may have merged this into an existing row.
        await loadApplications({ force: true }).catch(() => {});
    }
    return temp;
}

// Tracker status → what we write in the sheet's Status column.
const SHEET_STATUS = { inprocess: "Applied", interviewing: "Interviewing", successful: "Offer", rejected: "Rejected" };

export async function updateApplication(id, updates) {
    const before = cache;
    const app = cache?.find((a) => a.id === id);
    if (cache) {
        cache = cache.map((a) => (a.id === id ? { ...a, ...updates } : a));
        emit();
    }
    try {
        await apiFetch(`/api/applications/${encodeURIComponent(id)}`, { method: "PATCH", body: updates });
    } catch (e) {
        cache = before;
        emit();
        throw e;
    }
    // Rows that came from the ReachOut sheet: mirror the status there (best effort).
    if (updates.status && app?.jobId?.startsWith("sheet-") && SHEET_STATUS[updates.status]) {
        apiFetch("/api/sheet/status", { method: "POST", body: { jobId: app.jobId, status: SHEET_STATUS[updates.status] } }).catch((err) =>
            console.warn("[sheet] status not synced:", err.message)
        );
    }
}

export const updateApplicationStatus = (id, status) => updateApplication(id, { status });

export async function deleteApplication(id) {
    const before = cache;
    if (cache) {
        cache = cache.filter((a) => a.id !== id);
        emit();
    }
    try {
        await apiFetch(`/api/applications/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (e) {
        cache = before;
        emit();
        throw e;
    }
}

/** Job ids (and apply URLs, for entries without an id) already tracked. */
export function getAppliedJobKeys(apps = cache || []) {
    const ids = new Set();
    const urls = new Set();
    for (const a of apps) {
        if (a.jobId) ids.add(a.jobId);
        if (a.jobUrl && a.jobUrl !== "#") urls.add(a.jobUrl);
    }
    return { ids, urls };
}

export function isJobApplied(job, keys) {
    if (job.id && keys.ids.has(job.id)) return true;
    return Boolean(job.applyUrl && job.applyUrl !== "#" && keys.urls.has(job.applyUrl));
}

// Convert applications to CSV and trigger a browser download.
export function exportApplicationsToCSV(applications) {
    if (!applications || applications.length === 0) return;

    const headers = ["Company", "Role", "Contact / HR Name", "Contact / HR Email", "Date Applied", "Status", "Source", "Notes", "Job Link"];
    // Quote everything, and neutralise leading = + - @ so Excel can't run a
    // formula hidden in (say) a company name — "CSV injection".
    const escapeCsv = (val) => {
        let str = val === null || val === undefined ? "" : String(val);
        if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
        return `"${str.replace(/"/g, '""')}"`;
    };
    const statusLabels = { inprocess: "In Process", interviewing: "Interviewing", successful: "Successful / Offer", rejected: "Rejected" };

    const rows = applications.map((a) =>
        [a.company, a.role, a.contactName, a.contactEmail, a.dateApplied, statusLabels[a.status] || a.status, a.source, a.notes, a.jobUrl].map(escapeCsv)
    );
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob(["﻿" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Job_Applications_Tracker_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
