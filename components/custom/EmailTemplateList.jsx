"use client";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LoaderCircle, Trash2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

function EmailTemplateList() {
    const [templates, setTemplates] = useState(undefined);
    const [confirmingId, setConfirmingId] = useState(null);

    useEffect(() => {
        apiFetch("/api/templates")
            .then((d) => setTemplates(d.templates))
            .catch((e) => {
                notify(e.message, "error");
                setTemplates([]);
            });
    }, []);

    const handleDelete = async (tid) => {
        if (confirmingId !== tid) return setConfirmingId(tid);
        try {
            await apiFetch(`/api/templates/${encodeURIComponent(tid)}`, { method: "DELETE" });
            setTemplates((list) => list.filter((t) => t.tid !== tid));
            notify("Template deleted", "success");
        } catch (error) {
            notify(error.message || "Couldn't delete template", "error");
        } finally {
            setConfirmingId(null);
        }
    };

    return (
        <section className="mt-10">
            <h2 className="font-semibold text-lg mb-4">Your templates</h2>

            {templates === undefined ? (
                <div className="flex justify-center py-16">
                    <LoaderCircle className="animate-spin h-8 w-8 text-muted-foreground" />
                </div>
            ) : templates.length === 0 ? (
                <div className="flex flex-col items-center py-12 border border-dashed rounded-2xl">
                    <Image src="/landing.png" alt="" height={200} width={200} className="opacity-90" />
                    <p className="text-muted-foreground mt-4">No templates yet.</p>
                    <Link href="/dashboard/create">
                        <Button className="mt-4 gap-2">
                            <Plus className="h-4 w-4" /> Create your first template
                        </Button>
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {templates.map((item) => (
                        <div key={item.tid} className="group rounded-2xl border bg-card p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col">
                            <div className="rounded-xl bg-muted/60 flex items-center justify-center py-6">
                                <Image src="/emailbox.png" width={120} height={120} alt="" />
                            </div>
                            <p className="mt-4 font-medium line-clamp-2 min-h-[3rem]" title={item?.description}>
                                {item?.description || "Untitled template"}
                            </p>
                            <div className="mt-4 flex gap-2">
                                <Link href={`/editor/${item.tid}`} className="flex-1">
                                    <Button className="w-full gap-2">
                                        <Pencil className="h-4 w-4" /> Open
                                    </Button>
                                </Link>
                                <Button
                                    variant={confirmingId === item.tid ? "destructive" : "outline"}
                                    onClick={() => handleDelete(item.tid)}
                                    onBlur={() => setConfirmingId(null)}
                                    aria-label="Delete template"
                                    title={confirmingId === item.tid ? "Click again to confirm" : "Delete"}
                                >
                                    {confirmingId === item.tid ? "Confirm" : <Trash2 className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default EmailTemplateList;
