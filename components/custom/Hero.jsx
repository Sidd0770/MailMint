"use client";
import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Briefcase, Rocket, FileSpreadsheet, LayoutTemplate, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignInButton } from "@/components/custom/SignInButton";
import { useUserDetail } from "@/app/provider";

const FEATURES = [
    {
        href: "/jobs",
        icon: Briefcase,
        title: "Job Matcher",
        body: "Pull live roles from Greenhouse, Lever, Ashby, Remotive and more, then let AI rank them against your resume.",
        accent: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400",
    },
    {
        href: "/outreach",
        icon: Rocket,
        title: "Outreach",
        body: "Write a tailored email per recruiter from a job description, or bulk-send one intro. Resume attached, paced to protect your inbox.",
        accent: "text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-400",
    },
    {
        href: "/applications",
        icon: FileSpreadsheet,
        title: "Application Tracker",
        body: "Every email you send is logged automatically. Move applications through stages and export to Excel.",
        accent: "text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400",
    },
    {
        href: "/dashboard",
        icon: LayoutTemplate,
        title: "Email Templates",
        body: "Design responsive HTML emails with AI or a drag-and-drop editor, then export the code or send them directly.",
        accent: "text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-400",
    },
];

function Hero() {
    const { userDetail, status } = useUserDetail();
    const signedIn = Boolean(userDetail?.email);

    return (
        <main className="mx-auto max-w-6xl px-4 sm:px-6 pb-24">
            <section className="pt-16 sm:pt-24 text-center">
                <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Your job-hunt command centre
                </span>
                <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold tracking-tight">
                    Find the right roles. <span className="text-primary">Reach the right people.</span>
                </h1>
                <p className="mt-5 text-lg text-muted-foreground max-w-2xl mx-auto">
                    MailMint matches live job listings to your resume, writes personalised outreach emails, and keeps
                    track of every application, all in one place.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {!signedIn && status !== "loading" && <SignInButton label="Get started with Google" className="h-10 px-6" />}
                    {signedIn && <>
                    <Link href="/jobs">
                        <Button size="lg" className="gap-2">
                            Find jobs <ArrowRight className="h-4 w-4" />
                        </Button>
                    </Link>
                    <Link href="/outreach">
                        <Button size="lg" variant="outline">
                            Start outreach
                        </Button>
                    </Link>
                    </>}
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                    Bring your own Gemini API key and Gmail. Both are encrypted and only used on your behalf.
                </p>
            </section>

            <section className="mt-16 grid gap-4 sm:grid-cols-2">
                {FEATURES.map(({ href, icon: Icon, title, body, accent }) => (
                    <Link
                        key={href}
                        href={href}
                        className="group rounded-2xl border bg-card p-6 transition-all hover:shadow-md hover:-translate-y-0.5"
                    >
                        <div className={`inline-flex rounded-xl p-2.5 ${accent}`}>
                            <Icon className="h-5 w-5" />
                        </div>
                        <h2 className="mt-4 font-semibold text-lg flex items-center gap-2">
                            {title}
                            <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0" />
                        </h2>
                        <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{body}</p>
                    </Link>
                ))}
            </section>

            <section className="mt-16">
                <Image
                    src="/landing.png"
                    alt="MailMint template editor"
                    width={1200}
                    height={800}
                    className="rounded-2xl border shadow-sm w-full h-auto"
                />
            </section>
        </main>
    );
}

export default Hero;
