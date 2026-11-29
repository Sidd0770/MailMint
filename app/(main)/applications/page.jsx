"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Table,
    FileSpreadsheet,
    Download,
    Plus,
    Search,
    Trash2,
    Building2,
    Mail,
    Calendar,
    ExternalLink,
    Filter,
    Edit3,
    Check,
    X,
    Clock,
    Briefcase,
    Sparkles,
} from "lucide-react";
import {
    useApplications,
    addApplication,
    updateApplicationStatus,
    updateApplication,
    deleteApplication,
    exportApplicationsToCSV,
} from "@/lib/applications";
import { notify } from "@/lib/notify";

const STATUS_CONFIG = {
    inprocess: {
        label: "In Process",
        bg: "bg-amber-50 dark:bg-amber-950/40",
        text: "text-amber-700 dark:text-amber-400",
        border: "border-amber-300 dark:border-amber-800",
        dot: "bg-amber-500",
    },
    interviewing: {
        label: "Interviewing",
        bg: "bg-blue-50 dark:bg-blue-950/40",
        text: "text-blue-700 dark:text-blue-400",
        border: "border-blue-300 dark:border-blue-800",
        dot: "bg-blue-500",
    },
    successful: {
        label: "Successful / Offer",
        bg: "bg-green-50 dark:bg-green-950/40",
        text: "text-green-700 dark:text-green-400",
        border: "border-green-300 dark:border-green-800",
        dot: "bg-green-500",
    },
    rejected: {
        label: "Rejected",
        bg: "bg-red-50 dark:bg-red-950/40",
        text: "text-red-700 dark:text-red-400",
        border: "border-red-300 dark:border-red-800",
        dot: "bg-red-500",
    },
};

export default function ApplicationsPage() {
    const { applications, loading } = useApplications();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    // Editing note inline
    const [editingNoteId, setEditingNoteId] = useState(null);
    const [tempNoteText, setTempNoteText] = useState("");

    // New application form
    const [formData, setFormData] = useState({
        company: "",
        role: "Software Engineering Intern",
        contactName: "",
        contactEmail: "",
        dateApplied: new Date().toISOString().split("T")[0],
        source: "Cold HR Outreach",
        status: "inprocess",
        notes: "",
        jobUrl: "",
    });

    // ── Status counts ────────────────────────────────────────────────────────
    const stats = {
        total: applications.length,
        inprocess: applications.filter((a) => a.status === "inprocess").length,
        interviewing: applications.filter((a) => a.status === "interviewing").length,
        successful: applications.filter((a) => a.status === "successful").length,
        rejected: applications.filter((a) => a.status === "rejected").length,
    };

    // ── Filtered data ────────────────────────────────────────────────────────
    const filtered = applications.filter((app) => {
        const matchesStatus = statusFilter === "all" || app.status === statusFilter;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
            !q ||
            [app.company, app.role, app.contactName, app.contactEmail, app.notes].some((f) =>
                String(f || "").toLowerCase().includes(q)
            );
        return matchesStatus && matchesSearch;
    });

    // ── Handlers ─────────────────────────────────────────────────────────────
    // Mutations update the shared store immediately and roll back if the server rejects them.
    const handleStatusChange = (id, newStatus) =>
        updateApplicationStatus(id, newStatus)
            .then(() => notify(`Updated status to "${STATUS_CONFIG[newStatus]?.label || newStatus}"`, "success"))
            .catch((e) => notify(e.message, "error"));

    const handleDelete = (id, company) => {
        if (!confirm(`Remove application for ${company}?`)) return;
        deleteApplication(id)
            .then(() => notify(`Removed ${company}`))
            .catch((e) => notify(e.message, "error"));
    };

    const handleSaveNote = (id) => {
        setEditingNoteId(null);
        updateApplication(id, { notes: tempNoteText })
            .then(() => notify("Note saved", "success"))
            .catch((e) => notify(e.message, "error"));
    };

    const handleCreateApplication = (e) => {
        e.preventDefault();
        if (!formData.company.trim()) {
            notify("Company name is required", "error");
            return;
        }

        addApplication(formData).catch((err) => notify(err.message, "error"));
        setIsAddModalOpen(false);
        setFormData({
            company: "",
            role: "Software Engineering Intern",
            contactName: "",
            contactEmail: "",
            dateApplied: new Date().toISOString().split("T")[0],
            source: "Cold HR Outreach",
            status: "inprocess",
            notes: "",
            jobUrl: "",
        });
        notify(`Added ${formData.company} to your tracker`, "success");
    };

    return (
        <div className="px-4 sm:px-6 pt-10 pb-24">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                        <FileSpreadsheet className="h-8 w-8 text-primary" />
                        Application Tracker
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
                        Excel-style spreadsheet of all companies applied to, HR contacts emailed, and pipeline progress.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <Button
                        variant="outline"
                        className="gap-2 text-xs h-10"
                        onClick={() => exportApplicationsToCSV(applications)}
                        disabled={applications.length === 0}
                    >
                        <Download className="h-4 w-4" />
                        Export to Excel (CSV)
                    </Button>

                    <Button
                        className="gap-2 text-xs h-10"
                        onClick={() => setIsAddModalOpen(true)}
                    >
                        <Plus className="h-4 w-4" />
                        Add Application
                    </Button>
                </div>
            </div>

            {/* ── KPI Summary Cards ────────────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-8">
                <button
                    onClick={() => setStatusFilter("all")}
                    className={`p-4 rounded-xl border text-left transition-all ${
                        statusFilter === "all"
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-gray-300"
                    }`}
                >
                    <p className="text-xs text-gray-500">Total Applied</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{stats.total}</p>
                </button>

                <button
                    onClick={() => setStatusFilter("inprocess")}
                    className={`p-4 rounded-xl border text-left transition-all ${
                        statusFilter === "inprocess"
                            ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-500"
                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-amber-300"
                    }`}
                >
                    <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                        <p className="text-xs text-gray-500">In Process</p>
                    </div>
                    <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stats.inprocess}</p>
                </button>

                <button
                    onClick={() => setStatusFilter("interviewing")}
                    className={`p-4 rounded-xl border text-left transition-all ${
                        statusFilter === "interviewing"
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30 ring-1 ring-blue-500"
                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-blue-300"
                    }`}
                >
                    <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        <p className="text-xs text-gray-500">Interviewing</p>
                    </div>
                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{stats.interviewing}</p>
                </button>

                <button
                    onClick={() => setStatusFilter("successful")}
                    className={`p-4 rounded-xl border text-left transition-all ${
                        statusFilter === "successful"
                            ? "border-green-500 bg-green-50 dark:bg-green-950/30 ring-1 ring-green-500"
                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-green-300"
                    }`}
                >
                    <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        <p className="text-xs text-gray-500">Offers / Success</p>
                    </div>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">{stats.successful}</p>
                </button>

                <button
                    onClick={() => setStatusFilter("rejected")}
                    className={`p-4 rounded-xl border text-left transition-all ${
                        statusFilter === "rejected"
                            ? "border-red-500 bg-red-50 dark:bg-red-950/30 ring-1 ring-red-500"
                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-red-300"
                    }`}
                >
                    <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500"></span>
                        <p className="text-xs text-gray-500">Rejected</p>
                    </div>
                    <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{stats.rejected}</p>
                </button>
            </div>

            {/* ── Search & Filter Controls ─────────────────────────────────── */}
            <div className="bg-white dark:bg-gray-900 border rounded-2xl p-4 shadow-sm mb-6 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                    <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search company, HR, role, or notes..."
                        className="pl-9 text-xs h-9"
                    />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                    <span className="text-xs text-gray-400 flex items-center gap-1 whitespace-nowrap">
                        <Filter className="h-3 w-3" />
                        Status:
                    </span>
                    {["all", "inprocess", "interviewing", "successful", "rejected"].map((s) => (
                        <button
                            key={s}
                            onClick={() => setStatusFilter(s)}
                            className={`text-xs px-2.5 py-1 rounded-lg font-medium capitalize whitespace-nowrap transition-colors ${
                                statusFilter === s
                                    ? "bg-primary text-white"
                                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                            }`}
                        >
                            {s === "all" ? "All Statuses" : STATUS_CONFIG[s]?.label || s}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── Excel-like Spreadsheet Data Table ─────────────────────────── */}
            <div className="border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden bg-white dark:bg-gray-900 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                        <thead>
                            <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                <th className="py-3 px-4 w-12 text-center">#</th>
                                <th className="py-3 px-4 min-w-[160px]">Company</th>
                                <th className="py-3 px-4 min-w-[180px]">Role Applied For</th>
                                <th className="py-3 px-4 min-w-[200px]">HR / Contact</th>
                                <th className="py-3 px-4 min-w-[120px]">Date Applied</th>
                                <th className="py-3 px-4 min-w-[130px]">Source</th>
                                <th className="py-3 px-4 min-w-[170px]">Process State</th>
                                <th className="py-3 px-4 min-w-[220px]">Notes / Status Update</th>
                                <th className="py-3 px-4 w-16 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                            {filtered.map((app, index) => {
                                const cfg = STATUS_CONFIG[app.status] || STATUS_CONFIG.inprocess;
                                const isEditingNote = editingNoteId === app.id;

                                return (
                                    <tr
                                        key={app.id}
                                        className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors"
                                    >
                                        {/* Row # */}
                                        <td className="py-3 px-4 text-center text-xs text-gray-400 font-mono">
                                            {index + 1}
                                        </td>

                                        {/* Company */}
                                        <td className="py-3 px-4 font-semibold text-gray-900 dark:text-gray-100">
                                            <div className="flex items-center gap-2">
                                                <Building2 className="h-4 w-4 text-primary shrink-0" />
                                                <span className="truncate">{app.company}</span>
                                            </div>
                                        </td>

                                        {/* Role */}
                                        <td className="py-3 px-4 text-xs font-medium text-gray-700 dark:text-gray-300">
                                            <div className="flex items-center gap-1.5">
                                                <Briefcase className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                                <span>{app.role}</span>
                                            </div>
                                        </td>

                                        {/* HR Contact */}
                                        <td className="py-3 px-4 text-xs">
                                            {app.contactName || app.contactEmail ? (
                                                <div>
                                                    <p className="font-medium text-gray-800 dark:text-gray-200">
                                                        {app.contactName || "HR / Recruiter"}
                                                    </p>
                                                    {app.contactEmail && (
                                                        <a
                                                            href={`mailto:${app.contactEmail}`}
                                                            className="text-primary hover:underline flex items-center gap-1 text-[11px] mt-0.5"
                                                        >
                                                            <Mail className="h-3 w-3" />
                                                            {app.contactEmail}
                                                        </a>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-gray-400 italic text-xs">Direct Portal</span>
                                            )}
                                        </td>

                                        {/* Date Applied */}
                                        <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                                <span>{app.dateApplied || "—"}</span>
                                            </div>
                                        </td>

                                        {/* Source */}
                                        <td className="py-3 px-4 text-xs">
                                            <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-[11px] font-medium">
                                                {app.source || "Outreach"}
                                            </span>
                                        </td>

                                        {/* Process State (Interactive Selector) */}
                                        <td className="py-3 px-4">
                                            <div className="relative">
                                                <select
                                                    value={app.status}
                                                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                                    className={`w-full text-xs font-semibold rounded-lg px-2.5 py-1.5 border appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary ${cfg.bg} ${cfg.text} ${cfg.border}`}
                                                >
                                                    <option value="inprocess">🟡 In Process</option>
                                                    <option value="interviewing">🔵 Interviewing</option>
                                                    <option value="successful">🟢 Successful / Offer</option>
                                                    <option value="rejected">🔴 Rejected</option>
                                                </select>
                                            </div>
                                        </td>

                                        {/* Notes */}
                                        <td className="py-3 px-4 text-xs">
                                            {isEditingNote ? (
                                                <div className="flex items-center gap-1.5">
                                                    <Input
                                                        value={tempNoteText}
                                                        onChange={(e) => setTempNoteText(e.target.value)}
                                                        className="h-7 text-xs"
                                                        autoFocus
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") handleSaveNote(app.id);
                                                            if (e.key === "Escape") setEditingNoteId(null);
                                                        }}
                                                    />
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 w-7 p-0 text-green-600"
                                                        onClick={() => handleSaveNote(app.id)}
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 w-7 p-0 text-gray-400"
                                                        onClick={() => setEditingNoteId(null)}
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div
                                                    className="group/note flex items-center justify-between gap-1 cursor-pointer py-1"
                                                    onClick={() => {
                                                        setEditingNoteId(app.id);
                                                        setTempNoteText(app.notes || "");
                                                    }}
                                                    title="Click to edit note"
                                                >
                                                    <span className="text-gray-600 dark:text-gray-400 truncate max-w-[190px]">
                                                        {app.notes || <span className="text-gray-300 italic">+ add note</span>}
                                                    </span>
                                                    <Edit3 className="h-3 w-3 text-gray-300 group-hover/note:text-gray-600 opacity-0 group-hover/note:opacity-100 transition-opacity shrink-0" />
                                                </div>
                                            )}
                                        </td>

                                        {/* Actions */}
                                        <td className="py-3 px-4 text-center">
                                            <div className="flex items-center justify-center gap-1">
                                                {app.jobUrl && (
                                                    <button
                                                        onClick={() => window.open(app.jobUrl, "_blank")}
                                                        className="p-1.5 text-gray-400 hover:text-primary transition-colors"
                                                        title="Open Job Link"
                                                    >
                                                        <ExternalLink className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleDelete(app.id, app.company)}
                                                    className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                                                    title="Delete row"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {loading && (
                    <div className="text-center py-16 text-gray-400 text-sm">Loading your applications…</div>
                )}
                {!loading && filtered.length === 0 && (
                    <div className="text-center py-16 text-gray-400">
                        <FileSpreadsheet className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="font-medium text-sm">No applications found</p>
                        <p className="text-xs mt-1 opacity-70">
                            {searchQuery || statusFilter !== "all"
                                ? "Try clearing search or filters"
                                : "Emails sent in Outreach & jobs tracked will appear here automatically"}
                        </p>
                        <Button
                            size="sm"
                            className="mt-4 gap-1.5 text-xs"
                            onClick={() => setIsAddModalOpen(true)}
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Add Application Manually
                        </Button>
                    </div>
                )}
            </div>

            {/* ── Add Application Modal ─────────────────────────────────────── */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 max-w-md w-full shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-2 border-b">
                            <h3 className="font-semibold text-base flex items-center gap-2">
                                <Plus className="h-4 w-4 text-primary" />
                                Track New Application
                            </h3>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateApplication} className="space-y-3.5 text-sm">
                            <div>
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                    Company Name *
                                </label>
                                <Input
                                    value={formData.company}
                                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                                    placeholder="e.g. Google, Atlassian, Zomato"
                                    required
                                    className="text-xs mt-1"
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                    Role / Title
                                </label>
                                <Input
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                    placeholder="e.g. Software Engineer Intern"
                                    className="text-xs mt-1"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                        HR / Contact Name
                                    </label>
                                    <Input
                                        value={formData.contactName}
                                        onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                                        placeholder="e.g. Rahul Sharma"
                                        className="text-xs mt-1"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                        HR Email
                                    </label>
                                    <Input
                                        type="email"
                                        value={formData.contactEmail}
                                        onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                                        placeholder="rahul@company.com"
                                        className="text-xs mt-1"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                        Date Applied
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.dateApplied}
                                        onChange={(e) => setFormData({ ...formData, dateApplied: e.target.value })}
                                        className="text-xs mt-1"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                        Source / Method
                                    </label>
                                    <select
                                        value={formData.source}
                                        onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                                        className="w-full text-xs mt-1 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 px-3 py-2"
                                    >
                                        <option value="Cold HR Outreach">Cold HR Outreach</option>
                                        <option value="Workday / Career Site">Workday / Career Site</option>
                                        <option value="LinkedIn">LinkedIn</option>
                                        <option value="Referral">Employee Referral</option>
                                        <option value="Job Board (Remotive)">Job Board</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                    Process State
                                </label>
                                <select
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                    className="w-full text-xs mt-1 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 px-3 py-2"
                                >
                                    <option value="inprocess">🟡 In Process (Applied/Sent)</option>
                                    <option value="interviewing">🔵 Interviewing (OA/Call scheduled)</option>
                                    <option value="successful">🟢 Successful (Offer received)</option>
                                    <option value="rejected">🔴 Rejected</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                    Notes (Optional)
                                </label>
                                <Input
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    placeholder="e.g. Sent referral request with resume"
                                    className="text-xs mt-1"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsAddModalOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm">
                                    Save Application
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
