"use client";
import React, { useState, useRef } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Briefcase, Upload, FileText, X, LoaderCircle } from "lucide-react";

export default function JobDescriptionInput({ jobDescription, setJobDescription }) {
    const [loading, setLoading] = useState(false);
    const [jdFile, setJdFile] = useState(null);
    const [error, setError] = useState(null);
    const fileInputRef = useRef(null);

    const handleJdPdf = async (file) => {
        if (!file) return;

        if (file.type !== "application/pdf") {
            setError("Please upload a PDF file");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("File must be under 5MB");
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append("resume", file); // reuse the same parse-resume endpoint

            const res = await fetch("/api/parse-resume", {
                method: "POST",
                body: formData,
            });

            const data = await res.json();

            if (!res.ok || !data.success) {
                throw new Error(data.error || "Failed to parse PDF");
            }

            setJobDescription(data.text);
            setJdFile({ name: file.name, pages: data.pages });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const clearFile = () => {
        setJdFile(null);
        setJobDescription("");
        setError(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                Step 2: Job Description
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
                Paste the job description below, or upload a PDF of the job posting.
            </p>

            {/* PDF Upload Option */}
            <div className="flex items-center gap-3">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => handleJdPdf(e.target.files[0])}
                />
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                    className="gap-2"
                >
                    {loading ? (
                        <>
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                            Extracting...
                        </>
                    ) : (
                        <>
                            <Upload className="h-4 w-4" />
                            Upload JD as PDF
                        </>
                    )}
                </Button>

                {jdFile && (
                    <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-1.5 rounded-lg">
                        <FileText className="h-4 w-4" />
                        <span>{jdFile.name} ({jdFile.pages} page{jdFile.pages !== 1 ? "s" : ""})</span>
                        <button onClick={clearFile} className="ml-1 hover:text-red-500 transition-colors">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                )}
            </div>

            {error && (
                <p className="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg">
                    ❌ {error}
                </p>
            )}

            {/* Text area — always visible for editing */}
            <Textarea
                value={jobDescription}
                onChange={(e) => {
                    setJobDescription(e.target.value);
                    if (jdFile) setJdFile(null); // clear file badge if user edits manually
                }}
                placeholder={`Paste or type the job description here...\n\nExample:\nSoftware Engineer at Google\n\nWe're looking for a software engineer with experience in React, Node.js, and cloud platforms. The ideal candidate has 2+ years of experience building scalable web applications...`}
                rows={6}
                className="text-sm"
            />
            {jobDescription && (
                <p className="text-xs text-gray-400">
                    {jobDescription.length} characters
                </p>
            )}
        </div>
    );
}
