"use client";
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Sparkles,
    Send,
    LoaderCircle,
    ChevronRight,
    ChevronLeft,
    Rocket,
    CheckCircle,
    FileText,
    Zap,
} from "lucide-react";
import { useUserDetail } from "@/app/provider";
import { notify } from "@/lib/notify";
import ResumeUploader from "@/components/custom/ResumeUploader";
import JobDescriptionInput from "@/components/custom/JobDescriptionInput";
import ContactsFetcher from "@/components/custom/ContactsFetcher";
import OutreachEmailPreview from "@/components/custom/OutreachEmailPreview";
import BulkSendProgress from "@/components/custom/BulkSendProgress";
import BoilerplateEmailEditor, {
    DEFAULT_SUBJECT,
    DEFAULT_BODY,
} from "@/components/custom/BoilerplateEmailEditor";
import SetupBanner from "@/components/custom/SetupBanner";
import { useMe } from "@/app/provider";
import { apiFetch } from "@/lib/api";

const escapeHtml = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ─── Step configs per mode ─────────────────────────────────────────────────────
const JD_STEPS = [
    { id: 1, label: "Resume" },
    { id: 2, label: "Job Info" },
    { id: 3, label: "Contacts" },
    { id: 4, label: "Generate" },
    { id: 5, label: "Send" },
];

const BOILERPLATE_STEPS = [
    { id: 1, label: "Resume" },
    { id: 2, label: "Email" },
    { id: 3, label: "Contacts" },
    { id: 4, label: "Send" },
];

// ─── Helper: replace [First Name] / [Company] / [Your Name] ──────────────────
function applyPlaceholders(text, contact, senderName) {
    const firstName = contact.name ? contact.name.trim().split(" ")[0] : "[First Name]";
    return text
        .replace(/\[First Name\]/g, firstName)
        .replace(/\[Company\]/g, contact.company || "[Company]")
        .replace(/\[Your Name\]/g, senderName || "[Your Name]");
}

function htmlFromTemplate(text) {
    // Convert plain text template to simple HTML paragraphs
    const lines = text.split("\n");
    let html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222;">';
    let inList = false;

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("•") || trimmed.startsWith("-")) {
            if (!inList) {
                html += '<ul style="margin:0 0 12px 20px;padding:0;">';
                inList = true;
            }
            html += `<li style="margin-bottom:4px;">${escapeHtml(trimmed.replace(/^[•\-]\s*/, ""))}</li>`;
        } else {
            if (inList) {
                html += "</ul>";
                inList = false;
            }
            if (trimmed === "") {
                // skip blank lines between paragraphs — handled by margin
            } else {
                html += `<p style="margin:0 0 12px 0;">${escapeHtml(trimmed)}</p>`;
            }
        }
    }
    if (inList) html += "</ul>";
    html += "</div>";
    return html;
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function OutreachPage() {
    const { userDetail } = useUserDetail();
    const { me, refresh: refreshMe } = useMe();
    const resumeData = me?.resume || null; // saved to the account; attached by the server

    // Mode: "jd" | "boilerplate"
    const [mode, setMode] = useState(null); // null = not chosen yet

    // Step tracking (shared step 1 = Resume)
    const [currentStep, setCurrentStep] = useState(1);

    // ── Shared state ──
    const [contacts, setContacts] = useState([]);
    const [pendingContact, setPendingContact] = useState({ name: "", email: "", title: "", company: "" });
    const [senderName, setSenderName] = useState("");
    const [delayMinutes, setDelayMinutes] = useState(5);
    const [attachResume, setAttachResume] = useState(true);
    const [starting, setStarting] = useState(false);

    // The session loads asynchronously; prefill the signature name once it arrives.
    useEffect(() => {
        if (userDetail?.name) setSenderName((n) => n || userDetail.name);
    }, [userDetail?.name]);

    // ── Server-side campaign (Convex queue). The page only polls for progress. ──
    const [campaign, setCampaign] = useState(null);
    const [now, setNow] = useState(Date.now());

    const loadCampaign = async (id) => {
        const d = await apiFetch(`/api/campaigns/${id}`);
        setCampaign(d.campaign);
        return d.campaign;
    };

    // Resume showing a campaign that's still sending (e.g. after a reload).
    useEffect(() => {
        apiFetch("/api/campaigns")
            .then((d) => d.latest?.status === "running" && loadCampaign(d.latest.id))
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (campaign?.status !== "running") return;
        const poll = setInterval(() => loadCampaign(campaign.id).catch(() => {}), 5000);
        const tick = setInterval(() => setNow(Date.now()), 1000);
        return () => {
            clearInterval(poll);
            clearInterval(tick);
        };
    }, [campaign?.id, campaign?.status]); // eslint-disable-line react-hooks/exhaustive-deps

    const campaignJobs = campaign?.jobs || [];
    const isSending = campaign?.status === "running";
    const sendComplete = Boolean(campaign) && !isSending;
    const sendResults = campaignJobs
        .filter((j) => ["sent", "failed", "cancelled"].includes(j.status))
        .map((j) => ({
            to: j.to,
            contactName: j.contactName,
            status: j.status === "sent" ? "sent" : "failed",
            error: j.error || (j.status === "cancelled" ? "Cancelled" : null),
        }));
    const nextJob = campaignJobs.find((j) => j.status === "pending");
    const countdown = isSending && nextJob ? Math.max(0, Math.ceil((nextJob.sendAt - now) / 1000)) : 0;
    const nextContactName = nextJob ? nextJob.contactName || nextJob.to : "";

    // ── JD mode state ──
    const [jobDescription, setJobDescription] = useState("");
    const [customInstructions, setCustomInstructions] = useState("");
    const [generatedEmails, setGeneratedEmails] = useState([]);
    const [generating, setGenerating] = useState(false);
    const [genProgress, setGenProgress] = useState({ done: 0, total: 0 });

    // ── Boilerplate mode state ──
    const [bpSubject, setBpSubject] = useState(DEFAULT_SUBJECT);
    const [bpBody, setBpBody] = useState(DEFAULT_BODY);

    // ── Helpers ──
    const steps = mode === "boilerplate" ? BOILERPLATE_STEPS : JD_STEPS;
    const maxStep = steps.length;

    const savePendingContact = () => {
        if (pendingContact.name.trim() && pendingContact.email.trim()) {
            const emailClean = pendingContact.email.trim().toLowerCase();
            if (!contacts.some((c) => c.email.toLowerCase() === emailClean)) {
                setContacts((prev) => [
                    ...prev,
                    {
                        id: Date.now(),
                        name: pendingContact.name.trim(),
                        email: pendingContact.email.trim(),
                        title: pendingContact.title?.trim() || "",
                        company: pendingContact.company?.trim() || "",
                    },
                ]);
            }
            setPendingContact({ name: "", email: "", title: "", company: "" });
        }
    };

    const canProceed = () => {
        if (mode === "boilerplate") {
            switch (currentStep) {
                case 1: return !!resumeData;
                case 2: return bpSubject.trim().length >= 5 && bpBody.trim().length >= 30;
                case 3:
                    return (
                        contacts.length > 0 ||
                        (pendingContact.name.trim().length > 0 && pendingContact.email.trim().length > 0)
                    );
                case 4: return true;
                default: return false;
            }
        } else {
            // JD mode
            switch (currentStep) {
                case 1: return !!resumeData;
                case 2: return jobDescription.length >= 20 && senderName.length >= 2;
                case 3:
                    return (
                        contacts.length > 0 ||
                        (pendingContact.name.trim().length > 0 && pendingContact.email.trim().length > 0)
                    );
                case 4: return generatedEmails.filter((e) => e.status === "generated").length > 0;
                case 5: return true;
                default: return false;
            }
        }
    };

    const handleNextStep = () => {
        const contactStep = mode === "boilerplate" ? 3 : 3;
        if (currentStep === contactStep) savePendingContact();
        setCurrentStep((s) => Math.min(maxStep, s + 1));
    };

    // ── JD: Generate emails, one request per contact so no single request hits the serverless timeout ──
    const handleGenerate = async () => {
        setGenerating(true);
        setGeneratedEmails([]);
        setGenProgress({ done: 0, total: contacts.length });
        const results = [];

        for (const contact of contacts) {
            try {
                const res = await fetch("/api/generate-outreach-email", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        resumeText: resumeData.text,
                        jobDescription,
                        contacts: [contact],
                        senderName: senderName || userDetail?.name,
                        customInstructions,
                    }),
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.error || "Failed to generate email");
                results.push(...data.emails);
            } catch (err) {
                results.push({
                    contactName: contact.name,
                    contactEmail: contact.email,
                    contactTitle: contact.title,
                    contactCompany: contact.company,
                    subject: "",
                    body: "",
                    status: "error",
                    error: err.message,
                });
            }
            setGeneratedEmails([...results]);
            setGenProgress({ done: results.length, total: contacts.length });
        }

        const ok = results.filter((e) => e.status === "generated").length;
        const usedFallback = results.some((e) => e.warning);
        if (ok === 0) {
            notify("Couldn't generate any emails. Check your Gemini key and try again.", "error");
        } else {
            notify(`Generated ${ok}/${results.length} emails${usedFallback ? " (some used the fallback template)" : ""}`, "success");
            setCurrentStep(5);
        }
        setGenerating(false);
    };

    // ── Queue the campaign on the server: emails go out every `delayMinutes`
    //    from the user's own Gmail, even if this tab is closed. ──
    const handleSendAll = async () => {
        const name = senderName || userDetail?.name || "";
        const emails =
            mode === "boilerplate"
                ? contacts.map((c) => ({
                      to: c.email,
                      contactName: c.name,
                      company: c.company || "",
                      subject: applyPlaceholders(bpSubject, c, name),
                      html: htmlFromTemplate(applyPlaceholders(bpBody, c, name)),
                  }))
                : generatedEmails
                      .filter((e) => e.status === "generated")
                      .map((e) => ({
                          to: e.contactEmail,
                          contactName: e.contactName || "",
                          company: e.contactCompany || "",
                          subject: e.subject,
                          html: e.body,
                      }));
        if (emails.length === 0) return;

        const leftover = emails.find((e) => /\[[^\]\n]{2,80}\]/.test(`${e.subject} ${e.html}`));
        if (leftover) {
            notify(`The email to ${leftover.to} still has a [placeholder]. Fill it in before sending.`, "error");
            return;
        }

        setStarting(true);
        try {
            const roleHeadline = jobDescription.split("\n")[0]?.trim().replace(/^[-*#\s]+/, "").substring(0, 60);
            const { campaignId } = await apiFetch("/api/campaigns", {
                method: "POST",
                body: {
                    mode,
                    role: mode === "jd" && roleHeadline ? roleHeadline : "Software Engineering Intern",
                    senderName: name,
                    delayMinutes,
                    attachResume: attachResume && Boolean(resumeData),
                    emails,
                },
            });
            await loadCampaign(campaignId);
            notify(`Queued ${emails.length} emails. You can close this tab; sending continues.`, "success");
        } catch (err) {
            notify(err.message, "error");
        } finally {
            setStarting(false);
        }
    };

    const handleCancelSend = async () => {
        if (!campaign) return;
        try {
            const { cancelled } = await apiFetch(`/api/campaigns/${campaign.id}/cancel`, { method: "POST" });
            await loadCampaign(campaign.id);
            notify(`Stopped. ${cancelled} queued email${cancelled === 1 ? "" : "s"} cancelled.`);
        } catch (err) {
            notify(err.message, "error");
        }
    };

    const handleReset = () => {
        // A running campaign keeps sending on the server; only the form is reset.
        if (!isSending) setCampaign(null);
        setMode(null);
        setCurrentStep(1);
        setContacts([]);
        setPendingContact({ name: "", email: "", title: "", company: "" });
        setJobDescription("");
        setCustomInstructions("");
        setGeneratedEmails([]);
        setBpSubject(DEFAULT_SUBJECT);
        setBpBody(DEFAULT_BODY);
        setDelayMinutes(5);
    };

    const totalEmailsToSend = mode === "boilerplate"
        ? contacts.length
        : generatedEmails.filter((e) => e.status === "generated").length;

    // ── Render: Mode selector ──────────────────────────────────────────────────
    if (!mode) {
        return (
            <div className="px-4 sm:px-6 pt-10 pb-24">
                <div className="text-center mb-10">
                    <h1 className="text-3xl font-bold flex items-center justify-center gap-3">
                        <Rocket className="h-8 w-8 text-primary" />
                        Job Outreach
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-2">
                        Choose how you want to reach out today.
                    </p>
                </div>

                <div className="max-w-2xl mx-auto">
                    <SetupBanner needs={["gmail", "resume", "gemini"]} />
                    {isSending && (
                        <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-4 text-sm text-blue-800 dark:text-blue-200">
                            A campaign is sending in the background ({sendResults.length}/{campaign.total} done
                            {nextContactName ? `, next: ${nextContactName}` : ""}). It keeps going even if you close this tab.
                            <button onClick={handleCancelSend} className="ml-2 underline underline-offset-2">Stop it</button>
                        </div>
                    )}
                </div>

                <div className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* JD-Based card */}
                    <button
                        onClick={() => { setMode("jd"); setCurrentStep(1); }}
                        className="group text-left border-2 border-gray-200 dark:border-gray-700 hover:border-primary rounded-2xl p-6 transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                                <Sparkles className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                            </div>
                            <h2 className="text-lg font-semibold">JD-Based Outreach</h2>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                            Have a specific job posting? Upload your resume + JD and the AI writes a unique, tailored email for each contact.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-1.5">
                            {["AI-personalised", "Per-contact email", "JD required"].map((tag) => (
                                <span key={tag} className="text-xs px-2 py-0.5 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </button>

                    {/* Boilerplate card */}
                    <button
                        onClick={() => { setMode("boilerplate"); setCurrentStep(1); }}
                        className="group text-left border-2 border-gray-200 dark:border-gray-700 hover:border-primary rounded-2xl p-6 transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                                <Zap className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                            </div>
                            <h2 className="text-lg font-semibold">Boilerplate Intro</h2>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                            Reaching out cold to HRs without a specific JD? Write one polished intro email and bulk-send it to all your contacts.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-1.5">
                            {["No JD needed", "One email, many HRs", "Fully editable"].map((tag) => (
                                <span key={tag} className="text-xs px-2 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-full">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </button>
                </div>
            </div>
        );
    }

    // ── Render: Steps ─────────────────────────────────────────────────────────
    return (
        <div className="px-4 sm:px-6 pt-10 pb-24">
            {/* Page Title */}
            <div className="text-center mb-6">
                <h1 className="text-3xl font-bold flex items-center justify-center gap-3">
                    <Rocket className="h-8 w-8 text-primary" />
                    Job Outreach
                </h1>
                <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
                    {mode === "boilerplate" ? "Boilerplate Intro — bulk cold outreach to HRs" : "JD-Based — AI-personalised emails per contact"}
                    <button onClick={handleReset} className="ml-3 text-primary underline underline-offset-2 hover:no-underline text-xs">
                        switch mode
                    </button>
                </p>
            </div>

            <div className="max-w-2xl mx-auto">
                <SetupBanner needs={mode === "jd" ? ["gmail", "resume", "gemini"] : ["gmail", "resume"]} />
            </div>

            {/* Step Indicator */}
            <div className="flex items-center justify-center gap-1 mb-10">
                {steps.map((step, i) => (
                    <React.Fragment key={step.id}>
                        <button
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all
                                ${currentStep === step.id
                                    ? "bg-primary text-white shadow-md"
                                    : currentStep > step.id
                                        ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                                        : "bg-gray-100 dark:bg-gray-800 text-gray-400"
                                }`}
                            onClick={() => { if (step.id <= currentStep) setCurrentStep(step.id); }}
                        >
                            {currentStep > step.id ? (
                                <CheckCircle className="h-4 w-4" />
                            ) : (
                                <span className="w-5 h-5 flex items-center justify-center text-xs rounded-full border">
                                    {step.id}
                                </span>
                            )}
                            <span className="hidden sm:inline">{step.label}</span>
                        </button>
                        {i < steps.length - 1 && <ChevronRight className="h-4 w-4 text-gray-300" />}
                    </React.Fragment>
                ))}
            </div>

            {/* Step Content */}
            <div className="max-w-2xl mx-auto">
                <div className="bg-white dark:bg-gray-900 border rounded-2xl p-6 md:p-8 shadow-sm">

                    {/* Step 1: Resume (shared) */}
                    {currentStep === 1 && (
                        <div className="space-y-4">
                            <ResumeUploader resumeData={resumeData} onResumeExtracted={() => refreshMe()} />
                        </div>
                    )}

                    {/* ── BOILERPLATE MODE ───────────────────────────────── */}
                    {mode === "boilerplate" && (
                        <>
                            {/* Step 2: Edit email template */}
                            {currentStep === 2 && (
                                <div className="space-y-5">
                                    <BoilerplateEmailEditor
                                        subject={bpSubject}
                                        setSubject={setBpSubject}
                                        body={bpBody}
                                        setBody={setBpBody}
                                    />
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium">Your Name (shown in signature)</label>
                                        <Input
                                            value={senderName}
                                            onChange={(e) => setSenderName(e.target.value)}
                                            placeholder={userDetail?.name || "Your name"}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Step 3: Contacts */}
                            {currentStep === 3 && (
                                <ContactsFetcher
                                    contacts={contacts}
                                    setContacts={setContacts}
                                    pendingContact={pendingContact}
                                    setPendingContact={setPendingContact}
                                />
                            )}

                            {/* Step 4: Preview & Send */}
                            {currentStep === 4 && (
                                <div className="space-y-6">
                                    <h3 className="text-lg font-semibold flex items-center gap-2">
                                        <Send className="h-5 w-5 text-primary" />
                                        Step 4: Review & Send
                                    </h3>

                                    {/* Preview of what 1st contact receives */}
                                    {contacts.length > 0 && (
                                        <div className="border rounded-xl overflow-hidden">
                                            <div className="bg-gray-50 dark:bg-gray-800 px-4 py-2 text-xs text-gray-500 font-medium flex items-center gap-2">
                                                <FileText className="h-3.5 w-3.5" />
                                                Preview for: {contacts[0].name} ({contacts[0].email})
                                            </div>
                                            <div className="p-4 space-y-2">
                                                <p className="text-xs text-gray-400">Subject:</p>
                                                <p className="text-sm font-medium">
                                                    {applyPlaceholders(bpSubject, contacts[0], senderName || userDetail?.name)}
                                                </p>
                                                <p className="text-xs text-gray-400 mt-3">Body preview:</p>
                                                <pre className="text-sm whitespace-pre-wrap font-sans text-gray-700 dark:text-gray-300 leading-relaxed max-h-48 overflow-y-auto">
                                                    {applyPlaceholders(bpBody, contacts[0], senderName || userDetail?.name)}
                                                </pre>
                                            </div>
                                        </div>
                                    )}

                                    {/* Stats */}
                                    <div className="grid grid-cols-2 gap-4 text-center">
                                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                                            <p className="text-2xl font-bold text-blue-600">{contacts.length}</p>
                                            <p className="text-xs text-gray-500 mt-1">Contacts</p>
                                        </div>
                                        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
                                            <p className="text-2xl font-bold text-green-600">{resumeData ? "✓" : "—"}</p>
                                            <p className="text-xs text-gray-500 mt-1">Resume attached</p>
                                        </div>
                                    </div>

                                    {/* Send Results */}
                                    {(isSending || sendResults.length > 0) && (
                                        <BulkSendProgress
                                            sendResults={sendResults}
                                            isSending={isSending}
                                            totalEmails={campaign?.total || contacts.length}
                                            countdown={countdown}
                                            nextContactName={nextContactName}
                                            delayMinutes={delayMinutes}
                                        />
                                    )}

                                    {/* Delay selector + Send button */}
                                    {!sendComplete && contacts.length > 0 && (
                                        <div className="space-y-3">
                                            {!isSending && (
                                                <div className="flex items-center gap-3 text-sm">
                                                    <label className="text-gray-500 whitespace-nowrap">Delay between emails:</label>
                                                    <select
                                                        value={delayMinutes}
                                                        onChange={(e) => setDelayMinutes(Number(e.target.value))}
                                                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm"
                                                    >
                                                        <option value={1}>1 minute</option>
                                                        <option value={2}>2 minutes</option>
                                                        <option value={3}>3 minutes</option>
                                                        <option value={5}>5 minutes (recommended)</option>
                                                        <option value={10}>10 minutes</option>
                                                    </select>
                                                </div>
                                            )}
                                            {!isSending && (
                                                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                                                    <input
                                                        type="checkbox"
                                                        checked={attachResume && Boolean(resumeData)}
                                                        disabled={!resumeData}
                                                        onChange={(e) => setAttachResume(e.target.checked)}
                                                        className="h-4 w-4 accent-primary"
                                                    />
                                                    Attach my resume{resumeData ? ` (${resumeData.fileName})` : " (upload one first)"}
                                                </label>
                                            )}
                                            <Button
                                                className={`w-full py-6 text-lg ${isSending ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}`}
                                                onClick={isSending ? handleCancelSend : handleSendAll}
                                                disabled={starting}
                                            >
                                                {isSending ? (
                                                    <span className="flex items-center gap-2">
                                                        <LoaderCircle className="h-5 w-5 animate-spin" />
                                                        Stop Sending
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-2">
                                                        <Send className="h-5 w-5" />
                                                        Send to {contacts.length} Contacts ({delayMinutes}min apart)
                                                    </span>
                                                )}
                                            </Button>
                                        </div>
                                    )}

                                    {sendComplete && (
                                        <Button variant="outline" className="w-full" onClick={handleReset}>
                                            <Rocket className="h-4 w-4 mr-2" />
                                            Start New Campaign
                                        </Button>
                                    )}
                                </div>
                            )}
                        </>
                    )}

                    {/* ── JD MODE ───────────────────────────────────────── */}
                    {mode === "jd" && (
                        <>
                            {/* Step 2: Job Description */}
                            {currentStep === 2 && (
                                <div className="space-y-6">
                                    <JobDescriptionInput
                                        jobDescription={jobDescription}
                                        setJobDescription={setJobDescription}
                                    />
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Your Name (for the email signature)</label>
                                        <Input
                                            value={senderName}
                                            onChange={(e) => setSenderName(e.target.value)}
                                            placeholder={userDetail?.name || "Your name"}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">
                                            Background & Custom Tone Instructions (Optional)
                                        </label>
                                        <p className="text-xs text-gray-500">
                                            Tell the AI about your branch/major, preferred tone, or specific projects to highlight.
                                        </p>
                                        <Textarea
                                            value={customInstructions}
                                            onChange={(e) => setCustomInstructions(e.target.value)}
                                            placeholder="e.g. I am not a CS major. Focus on my practical full-stack projects. Keep the tone casual and direct."
                                            rows={3}
                                            className="text-sm"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Step 3: Contacts */}
                            {currentStep === 3 && (
                                <ContactsFetcher
                                    contacts={contacts}
                                    setContacts={setContacts}
                                    pendingContact={pendingContact}
                                    setPendingContact={setPendingContact}
                                />
                            )}

                            {/* Step 4: Generate */}
                            {currentStep === 4 && (
                                <div className="space-y-6">
                                    <h3 className="text-lg font-semibold flex items-center gap-2">
                                        <Sparkles className="h-5 w-5 text-primary" />
                                        Step 4: Generate Personalized Emails
                                    </h3>
                                    <div className="grid grid-cols-3 gap-4 text-center">
                                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                                            <p className="text-2xl font-bold text-blue-600">{resumeData?.pages || 0}</p>
                                            <p className="text-xs text-gray-500 mt-1">Resume Pages</p>
                                        </div>
                                        <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-xl">
                                            <p className="text-2xl font-bold text-purple-600">{contacts.length}</p>
                                            <p className="text-xs text-gray-500 mt-1">Contacts</p>
                                        </div>
                                        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
                                            <p className="text-2xl font-bold text-green-600">{contacts.length}</p>
                                            <p className="text-xs text-gray-500 mt-1">Emails to Generate</p>
                                        </div>
                                    </div>
                                    <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-xl text-sm text-yellow-800 dark:text-yellow-200">
                                        <p className="font-medium">⚡ How it works:</p>
                                        <ul className="mt-2 space-y-1 ml-4 list-disc">
                                            <li>AI reads your resume + job description</li>
                                            <li>Generates a unique personalised email for each contact</li>
                                            <li>References the contact&apos;s role and company specifically</li>
                                            <li>You can review and edit subjects before sending</li>
                                        </ul>
                                    </div>
                                    <Button className="w-full py-6 text-lg" onClick={handleGenerate} disabled={generating}>
                                        {generating ? (
                                            <span className="flex items-center gap-2">
                                                <LoaderCircle className="h-5 w-5 animate-spin" />
                                                Generating {Math.min(genProgress.done + 1, genProgress.total)} of {genProgress.total}…
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-2">
                                                <Sparkles className="h-5 w-5" />
                                                Generate All Emails
                                            </span>
                                        )}
                                    </Button>
                                </div>
                            )}

                            {/* Step 5: Review & Send */}
                            {currentStep === 5 && (
                                <div className="space-y-6">
                                    {generatedEmails.length > 0 && (
                                        <OutreachEmailPreview emails={generatedEmails} setEmails={setGeneratedEmails} />
                                    )}
                                    {(isSending || sendResults.length > 0) && (
                                        <BulkSendProgress
                                            sendResults={sendResults}
                                            isSending={isSending}
                                            totalEmails={campaign?.total || totalEmailsToSend}
                                            countdown={countdown}
                                            nextContactName={nextContactName}
                                            delayMinutes={delayMinutes}
                                        />
                                    )}
                                    {!sendComplete && totalEmailsToSend > 0 && (
                                        <div className="space-y-3">
                                            {!isSending && (
                                                <div className="flex items-center gap-3 text-sm">
                                                    <label className="text-gray-500 whitespace-nowrap">Delay between emails:</label>
                                                    <select
                                                        value={delayMinutes}
                                                        onChange={(e) => setDelayMinutes(Number(e.target.value))}
                                                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm"
                                                    >
                                                        <option value={1}>1 minute</option>
                                                        <option value={2}>2 minutes</option>
                                                        <option value={3}>3 minutes</option>
                                                        <option value={5}>5 minutes (recommended)</option>
                                                        <option value={10}>10 minutes</option>
                                                    </select>
                                                </div>
                                            )}
                                            {!isSending && (
                                                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                                                    <input
                                                        type="checkbox"
                                                        checked={attachResume && Boolean(resumeData)}
                                                        disabled={!resumeData}
                                                        onChange={(e) => setAttachResume(e.target.checked)}
                                                        className="h-4 w-4 accent-primary"
                                                    />
                                                    Attach my resume{resumeData ? ` (${resumeData.fileName})` : " (upload one first)"}
                                                </label>
                                            )}
                                            <Button
                                                className={`w-full py-6 text-lg ${isSending ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}`}
                                                onClick={isSending ? handleCancelSend : handleSendAll}
                                                disabled={starting}
                                            >
                                                {isSending ? (
                                                    <span className="flex items-center gap-2">
                                                        <LoaderCircle className="h-5 w-5 animate-spin" />
                                                        Stop Sending
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-2">
                                                        <Send className="h-5 w-5" />
                                                        Send {totalEmailsToSend} Emails ({delayMinutes}min apart)
                                                    </span>
                                                )}
                                            </Button>
                                        </div>
                                    )}
                                    {sendComplete && (
                                        <Button variant="outline" className="w-full" onClick={handleReset}>
                                            <Rocket className="h-4 w-4 mr-2" />
                                            Start New Outreach Campaign
                                        </Button>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Navigation Buttons */}
                <div className="flex justify-between mt-6">
                    <Button
                        variant="outline"
                        onClick={() => currentStep === 1 ? handleReset() : setCurrentStep((s) => s - 1)}
                        className="gap-1"
                    >
                        <ChevronLeft className="h-4 w-4" />
                        {currentStep === 1 ? "Back to modes" : "Back"}
                    </Button>

                    {/* Show Next only on non-final, non-generate steps */}
                    {(() => {
                        const isLastStep = currentStep === maxStep;
                        const isGenerateStep = mode === "jd" && currentStep === 4;
                        if (!isLastStep && !isGenerateStep) {
                            return (
                                <Button onClick={handleNextStep} disabled={!canProceed()} className="gap-1">
                                    Next
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                            );
                        }
                        return null;
                    })()}
                </div>
            </div>
        </div>
    );
}
