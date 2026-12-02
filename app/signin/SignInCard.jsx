"use client";
import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, KeyRound, Mail } from "lucide-react";
import { SignInButton } from "@/components/custom/SignInButton";
import { Logo } from "@/components/custom/Header";

const ERRORS = {
    AccessDenied: "This Google account isn't allowed to use this deployment.",
    OAuthCallback: "Google sign-in failed. Please try again.",
    Callback: "Sign-in failed. Please try again.",
    Default: "Something went wrong signing you in.",
};

export default function SignInCard() {
    const params = useSearchParams();
    const callbackUrl = params.get("callbackUrl") || "/jobs";
    const error = params.get("error");

    return (
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
            <Logo />
            <h1 className="mt-6 text-2xl font-bold tracking-tight">Sign in to MailMint</h1>
            <p className="mt-1 text-sm text-muted-foreground">Use your Google account. No password to remember.</p>

            {error && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                    {ERRORS[error] || ERRORS.Default}
                </p>
            )}

            <SignInButton className="mt-6 w-full" callbackUrl={callbackUrl} label="Continue with Google" />

            <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-2.5">
                    <KeyRound className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                    You add your own Gemini API key once; it’s encrypted and reused on every sign-in.
                </li>
                <li className="flex gap-2.5">
                    <Mail className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                    Emails go out from your own Gmail via a Google App Password.
                </li>
                <li className="flex gap-2.5">
                    <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                    Secrets are encrypted (AES-256-GCM) and never sent back to your browser.
                </li>
            </ul>
            <p className="mt-6 text-xs text-muted-foreground">
                <Link href="/" className="underline underline-offset-2">Back to home</Link>
            </p>
        </div>
    );
}
