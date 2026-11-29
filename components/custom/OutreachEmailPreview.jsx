"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Mail, Edit3, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { sanitizeEmailHtml } from "@/lib/utils";

export default function OutreachEmailPreview({ emails, setEmails }) {
    const [expandedIndex, setExpandedIndex] = useState(0);
    const [editingSubject, setEditingSubject] = useState(null);

    const toggleExpand = (index) => {
        setExpandedIndex(expandedIndex === index ? -1 : index);
    };

    const updateSubject = (index, newSubject) => {
        const updated = [...emails];
        updated[index] = { ...updated[index], subject: newSubject };
        setEmails(updated);
        setEditingSubject(null);
    };

    if (!emails || emails.length === 0) return null;

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
                <Mail className="h-5 w-5 text-primary" />
                Step 5: Review Generated Emails
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
                Review and edit subjects before sending. Click on any email to preview it.
            </p>

            <div className="space-y-3 max-h-[500px] overflow-y-auto">
                {emails.map((email, index) => (
                    <div
                        key={index}
                        className={`border rounded-xl overflow-hidden transition-all ${
                            email.status === "error"
                                ? "border-red-300 bg-red-50 dark:bg-red-900/20"
                                : "border-gray-200 dark:border-gray-700"
                        }`}
                    >
                        {/* Header */}
                        <div
                            className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50"
                            onClick={() => toggleExpand(index)}
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-sm">{email.contactName}</span>
                                    <span className="text-xs text-gray-400">({email.contactEmail})</span>
                                </div>
                                {email.status === "error" ? (
                                    <p className="text-xs text-red-500 mt-1">
                                        ❌ Failed to generate: {email.error}
                                    </p>
                                ) : (
                                    <div className="flex items-center gap-1 mt-1">
                                        {editingSubject === index ? (
                                            <div className="flex items-center gap-2 w-full" onClick={(e) => e.stopPropagation()}>
                                                <Input
                                                    value={email.subject}
                                                    onChange={(e) => {
                                                        const updated = [...emails];
                                                        updated[index] = { ...updated[index], subject: e.target.value };
                                                        setEmails(updated);
                                                    }}
                                                    className="text-xs h-7"
                                                    autoFocus
                                                />
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 w-7 p-0"
                                                    onClick={() => setEditingSubject(null)}
                                                >
                                                    <Check className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        ) : (
                                            <>
                                                <p className="text-xs text-gray-500 truncate">
                                                    📧 {email.subject}
                                                </p>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-5 w-5 p-0 shrink-0"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingSubject(index);
                                                    }}
                                                >
                                                    <Edit3 className="h-3 w-3" />
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                )}
                                {email.warning && (
                                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                                        ⚠️ {email.warning}
                                    </p>
                                )}
                            </div>
                            <div className="shrink-0 ml-2">
                                {expandedIndex === index ? (
                                    <EyeOff className="h-4 w-4 text-gray-400" />
                                ) : (
                                    <Eye className="h-4 w-4 text-gray-400" />
                                )}
                            </div>
                        </div>

                        {/* Expanded Email Preview */}
                        {expandedIndex === index && email.body && (
                            <div className="border-t p-4 bg-white dark:bg-gray-900">
                                <div
                                    className="prose prose-sm max-w-none dark:prose-invert"
                                    dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(email.body) }}
                                />
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
