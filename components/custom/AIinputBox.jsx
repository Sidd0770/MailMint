"use client";
import React, { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import Prompt from "@/Data/Prompt";
import Link from "next/link";
import { LoaderCircle, Sparkles } from "lucide-react";
import { notify } from "@/lib/notify";
import { useRouter } from "next/navigation";
import { apiFetch, needsSetup } from "@/lib/api";

export function AIinputBox() {
    const [userInput, setUserInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [setupNeeded, setSetupNeeded] = useState(false);
    const router = useRouter();

    const onGenerate = async () => {
        setLoading(true);
        setSetupNeeded(false);
        try {
            const design = await fetch("/api/ai-email-generator", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: `${Prompt.EMAIL_PROMPT}\n-${userInput}` }),
            }).then(async (r) => {
                const data = await r.json().catch(() => ({}));
                if (!r.ok) throw Object.assign(new Error(data.error || "Generation failed"), { code: data.code });
                return data;
            });
            const { tid } = await apiFetch("/api/templates", { method: "POST", body: { design, description: userInput } });
            notify("Template generated", "success");
            router.push("/editor/" + tid);
        } catch (e) {
            if (needsSetup(e)) setSetupNeeded(true);
            notify(e.message || "Failed to generate template", "error");
            setLoading(false);
        }
    };

    return (
        <div className="mt-5 flex flex-col gap-3">
            <label htmlFor="template-prompt" className="text-sm font-medium">
                Describe the email you want
            </label>
            <Textarea
                id="template-prompt"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="e.g. A product launch email for a note-taking app with a hero image, three feature highlights and a sign-up button"
                rows={5}
                className="text-base"
            />
            {setupNeeded && (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                    Add your Gemini API key in <Link href="/settings" className="underline">Settings</Link> to generate templates.
                </p>
            )}
            <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                    {userInput.trim().length < 10 ? "At least 10 characters" : `${userInput.length} characters`}
                </p>
                <Button disabled={userInput.trim().length < 10 || loading} onClick={onGenerate} className="gap-2">
                    {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {loading ? "Generating…" : "Generate"}
                </Button>
            </div>
        </div>
    );
}
