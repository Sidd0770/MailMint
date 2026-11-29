"use client";
import React, { useState, useEffect } from "react";
import { CheckCircle, XCircle, LoaderCircle, Send, Timer, Clock } from "lucide-react";

function formatCountdown(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function BulkSendProgress({
    sendResults,
    isSending,
    totalEmails,
    countdown = 0,
    nextContactName = "",
    delayMinutes = 5,
}) {
    if (!isSending && (!sendResults || sendResults.length === 0)) return null;

    const sent = sendResults?.filter((r) => r.status === "sent").length || 0;
    const failed = sendResults?.filter((r) => r.status === "failed").length || 0;
    const processed = sendResults?.length || 0;
    const progress = totalEmails > 0 ? Math.round((processed / totalEmails) * 100) : 0;
    const isWaiting = isSending && countdown > 0;

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
                <Send className="h-5 w-5 text-primary" />
                Sending Progress
            </h3>

            {/* Progress Bar */}
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                <div
                    className="h-full rounded-full transition-all duration-500 ease-out bg-gradient-to-r from-blue-500 to-green-500"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Stats */}
            <div className="flex gap-6 text-sm flex-wrap">
                <div className="flex items-center gap-1">
                    {isSending ? (
                        <LoaderCircle className="h-4 w-4 animate-spin text-blue-500" />
                    ) : (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                    )}
                    <span>
                        {processed} / {totalEmails} processed
                    </span>
                </div>
                {sent > 0 && (
                    <div className="flex items-center gap-1 text-green-600">
                        <CheckCircle className="h-4 w-4" />
                        <span>{sent} sent</span>
                    </div>
                )}
                {failed > 0 && (
                    <div className="flex items-center gap-1 text-red-500">
                        <XCircle className="h-4 w-4" />
                        <span>{failed} failed</span>
                    </div>
                )}
            </div>

            {/* Countdown timer between sends */}
            {isWaiting && (
                <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                    <Timer className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 animate-pulse" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                            Waiting {formatCountdown(countdown)} before next email
                        </p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                            {nextContactName
                                ? `Next: ${nextContactName}`
                                : `${totalEmails - processed} email${totalEmails - processed !== 1 ? "s" : ""} remaining`
                            }
                            {" — "}{delayMinutes}-minute gap to protect Gmail reputation
                        </p>
                    </div>
                    <div className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                        {formatCountdown(countdown)}
                    </div>
                </div>
            )}

            {/* Sending current email indicator */}
            {isSending && countdown === 0 && processed < totalEmails && (
                <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm text-blue-700 dark:text-blue-300">
                    <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                    <span>
                        Sending email {processed + 1} of {totalEmails}
                        {nextContactName ? ` to ${nextContactName}` : ""}...
                    </span>
                </div>
            )}

            {/* Individual Results */}
            {sendResults && sendResults.length > 0 && (
                <div className="max-h-48 overflow-y-auto space-y-1">
                    {sendResults.map((result, index) => (
                        <div
                            key={index}
                            className={`flex items-center gap-2 p-2 rounded text-sm ${
                                result.status === "sent"
                                    ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                                    : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
                            }`}
                        >
                            {result.status === "sent" ? (
                                <CheckCircle className="h-4 w-4 shrink-0" />
                            ) : (
                                <XCircle className="h-4 w-4 shrink-0" />
                            )}
                            <span className="truncate">
                                {result.contactName} ({result.to})
                                {result.status === "failed" && ` — ${result.error}`}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Estimated time remaining */}
            {isSending && processed < totalEmails && processed > 0 && (
                <p className="text-xs text-gray-400 flex items-center gap-1.5">
                    <Clock className="h-3 w-3" />
                    Est. time remaining: ~{Math.ceil((totalEmails - processed) * delayMinutes)} min
                </p>
            )}

            {/* Completion Message */}
            {!isSending && sendResults && sendResults.length === totalEmails && (
                <div className={`p-4 rounded-xl text-center ${
                    failed === 0
                        ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200"
                        : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200"
                }`}>
                    <p className="text-lg font-semibold">
                        {failed === 0 ? "🎉 All emails sent successfully!" : `⚠️ ${sent} sent, ${failed} failed`}
                    </p>
                    <p className="text-sm mt-1 opacity-75">
                        {failed === 0
                            ? "Your outreach campaign is complete."
                            : "Check the failed emails above and retry if needed."
                        }
                    </p>
                </div>
            )}
        </div>
    );
}
