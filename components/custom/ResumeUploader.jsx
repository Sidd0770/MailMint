"use client";
import React, { useRef, useState } from "react";
import { Upload, FileText, CheckCircle, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

const MAX_BYTES = 3 * 1024 * 1024;

// Uploads to /api/resume: the server parses the text and stores the PDF in the
// user's account, so it's reused for matching and attachments on every sign-in.
export default function ResumeUploader({ onResumeExtracted, resumeData, hideTitle = false }) {
    const [dragOver, setDragOver] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const fileInputRef = useRef(null);

    const handleFile = async (file) => {
        if (!file) return;
        if (file.type !== "application/pdf") return setError("Please upload a PDF file");
        if (file.size > MAX_BYTES) return setError("File must be under 3MB");

        setLoading(true);
        setError(null);
        try {
            const form = new FormData();
            form.append("resume", file);
            const data = await apiFetch("/api/resume", { method: "POST", form });
            onResumeExtracted?.(data.resume);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const input = (
        <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
        />
    );

    return (
        <div className="space-y-4">
            {!hideTitle && (
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Step 1: Your Resume
                </h3>
            )}

            {resumeData ? (
                <div className="border-2 border-green-300 bg-green-50 dark:bg-green-900/20 dark:border-green-700 rounded-xl p-5">
                    {input}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                            <CheckCircle className="h-6 w-6 text-green-600 shrink-0" />
                            <div className="min-w-0">
                                <p className="font-medium text-green-800 dark:text-green-300 truncate">{resumeData.fileName}</p>
                                <p className="text-sm text-green-700 dark:text-green-400">
                                    {resumeData.pages} page(s) • {resumeData.text?.length || 0} characters • saved to your account
                                </p>
                            </div>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={loading}>
                            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            Replace
                        </Button>
                    </div>
                    {resumeData.text && (
                        <div className="mt-4 p-3 bg-white dark:bg-gray-800 rounded-lg max-h-32 overflow-y-auto">
                            <p className="text-xs text-gray-500 font-mono whitespace-pre-wrap">{resumeData.text.substring(0, 500)}…</p>
                        </div>
                    )}
                </div>
            ) : (
                <div
                    role="button"
                    tabIndex={0}
                    className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all
                        ${dragOver ? "border-primary bg-primary/5 scale-[1.01]" : "border-gray-300 dark:border-gray-600 hover:border-primary/50"}
                        ${loading ? "opacity-60 pointer-events-none" : ""}`}
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        handleFile(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
                >
                    {input}
                    {loading ? (
                        <div className="flex flex-col items-center gap-3">
                            <LoaderCircle className="h-10 w-10 animate-spin text-primary" />
                            <p className="text-gray-600 dark:text-gray-300">Reading and saving your resume…</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3">
                            <Upload className="h-10 w-10 text-gray-400" />
                            <div>
                                <p className="font-medium text-gray-700 dark:text-gray-200">Drop your resume PDF here</p>
                                <p className="text-sm text-gray-400 mt-1">or click to browse • PDF only • Max 3MB</p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}
        </div>
    );
}
