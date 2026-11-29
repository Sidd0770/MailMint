"use client";
import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useMe } from "@/app/provider";

const LABELS = { gemini: "Gemini API key", gmail: "Gmail", resume: "resume" };

/** Shows what's missing for this page (e.g. needs={["gemini","gmail"]}) with a link to Settings. */
export default function SetupBanner({ needs = [] }) {
    const { me, loading } = useMe();
    if (loading || !me) return null;
    const missing = needs.filter((n) => (n === "resume" ? !me.resume : !me.credentials?.[n]));
    if (missing.length === 0) return null;

    return (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <p className="flex-1">
                Finish setup to use everything here: add your {missing.map((m) => LABELS[m]).join(" and ")}.
            </p>
            <Link href="/settings" className="font-medium underline underline-offset-2 whitespace-nowrap">
                Open Settings
            </Link>
        </div>
    );
}
