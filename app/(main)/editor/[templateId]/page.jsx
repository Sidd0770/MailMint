"use client";
import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useEmailTemplate } from "@/app/provider";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

// Dynamic imports split heavy editor code for faster page loads
const EditorHeader = dynamic(() => import("@/components/custom/EditorHeader"));
const Canvas = dynamic(() => import("@/components/custom/Canvas"));
const ElementsSideBar = dynamic(() => import("@/components/custom/ElementsSideBar"));
const Settings = dynamic(() => import("@/components/custom/Settings"));

function CenteredMessage({ children }) {
    return <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-center px-6">{children}</div>;
}

export default function EditorPage() {
    const [viewHtmlCode, setViewHtmlCode] = useState(false);
    const { templateId } = useParams();
    const { setEmailTemplate } = useEmailTemplate();
    const [status, setStatus] = useState("loading"); // loading | ready | notfound | error

    useEffect(() => {
        let cancelled = false;
        setStatus("loading");
        apiFetch(`/api/templates/${encodeURIComponent(templateId)}`)
            .then(({ template }) => {
                if (cancelled) return;
                setEmailTemplate(Array.isArray(template.design) ? template.design : []);
                setStatus("ready");
            })
            .catch((e) => !cancelled && setStatus(e.status === 404 ? "notfound" : "error"));
        return () => {
            cancelled = true;
        };
    }, [templateId, setEmailTemplate]);

    if (status !== "ready") {
        return (
            <CenteredMessage>
                {status === "loading" ? (
                    <>
                        <LoaderCircle className="h-8 w-8 animate-spin text-primary" />
                        <p className="text-muted-foreground">Loading template…</p>
                    </>
                ) : (
                    <>
                        <h2 className="text-xl font-semibold">
                            {status === "notfound" ? "Template not found" : "Couldn't load this template"}
                        </h2>
                        <Link href="/dashboard">
                            <Button>Back to dashboard</Button>
                        </Link>
                    </>
                )}
            </CenteredMessage>
        );
    }

    return (
        <div>
            <EditorHeader viewHtmlCode={(v) => setViewHtmlCode(v)} />
            <div className="grid grid-cols-5">
                <ElementsSideBar />
                <div className="col-span-3 bg-gray-100 dark:bg-gray-900">
                    <Canvas viewHtmlCode={viewHtmlCode} closeDialog={() => setViewHtmlCode(false)} />
                </div>
                <Settings />
            </div>
        </div>
    );
}
