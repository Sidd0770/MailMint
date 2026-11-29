"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, LoaderCircle, LayoutTemplate } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AIinputBox } from "@/components/custom/AIinputBox";
import { Button } from "@/components/ui/button";
import { useEmailTemplate } from "@/app/provider";
import { notify } from "@/lib/notify";
import { apiFetch } from "@/lib/api";

export default function Create() {
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const { setEmailTemplate } = useEmailTemplate();

    const handleStartNow = async () => {
        setLoading(true);
        try {
            const { tid } = await apiFetch("/api/templates", { method: "POST", body: { design: [], description: "Blank template" } });
            setEmailTemplate([]);
            router.push("/editor/" + tid);
        } catch (e) {
            console.error("Error creating blank template", e);
            notify("Couldn't create template", "error");
            setLoading(false);
        }
    };

    return (
        <main className="mx-auto max-w-2xl px-4 sm:px-6 pt-12 pb-24">
            <div className="text-center">
                <h1 className="font-bold text-3xl tracking-tight">Create a new email template</h1>
                <p className="text-muted-foreground mt-2">Describe it and let AI draft it, or start from a blank canvas.</p>
            </div>

            {(
                <Tabs defaultValue="AI" className="w-full mt-10">
                    <TabsList className="grid grid-cols-2 w-full">
                        <TabsTrigger value="AI" className="gap-2">
                            <Sparkles className="h-4 w-4" /> Create with AI
                        </TabsTrigger>
                        <TabsTrigger value="Scratch" className="gap-2">
                            <LayoutTemplate className="h-4 w-4" /> Start from scratch
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="AI">
                        <AIinputBox />
                    </TabsContent>
                    <TabsContent value="Scratch">
                        <div className="mt-5 rounded-2xl border p-8 text-center">
                            <p className="text-muted-foreground">
                                Open the drag-and-drop editor with an empty layout.
                            </p>
                            <Button onClick={handleStartNow} disabled={loading} className="mt-5 gap-2">
                                {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Open blank editor
                            </Button>
                        </div>
                    </TabsContent>
                </Tabs>
            )}
        </main>
    );
}
