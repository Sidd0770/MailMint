"use client";
import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Mail, Info } from "lucide-react";

// Generic starting point. [First Name], [Company] and [Your Name] are filled in
// per contact; anything else in [brackets] must be replaced before sending.
export const DEFAULT_SUBJECT = "Introduction: [Your Name] | interested in roles at [Company]";

export const DEFAULT_BODY = `Hi [First Name],

My name is [Your Name], and I'm reaching out in case there are any relevant openings at [Company].

A quick snapshot of my background:
• [Your background: degree, college, graduation year]
• [Your strongest project or achievement, with a number if you have one]
• [The skills most relevant to the roles you want]

I've attached my resume for reference. Would you be open to a quick chat, or could you point me to the right person for internship or entry-level openings?

Thanks,
[Your Name]`;

export default function BoilerplateEmailEditor({ subject, setSubject, body, setBody }) {
    const unfilled = (`${subject}\n${body}`.match(/\[(?!First Name\]|Company\]|Your Name\])[^\]]+\]/g) || []).length;

    return (
        <div className="space-y-5">
            <h3 className="text-lg font-semibold flex items-center gap-2">
                <Mail className="h-5 w-5 text-primary" />
                Step 2: Write your intro email
            </h3>

            <div className="flex gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 p-3 text-xs text-blue-800 dark:text-blue-200">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                    <code>[First Name]</code>, <code>[Company]</code> and <code>[Your Name]</code> are filled in automatically for each contact.
                    Replace the other <code>[bracketed]</code> parts with your own details.
                    {unfilled > 0 && <strong className="block mt-1 text-amber-700 dark:text-amber-300">{unfilled} placeholder{unfilled > 1 ? "s" : ""} still to fill in.</strong>}
                </p>
            </div>

            <div className="space-y-1.5">
                <label className="text-sm font-medium">Subject</label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Introduction: Priya Sharma | Full-Stack + ML" />
            </div>

            <div className="space-y-1.5">
                <label className="text-sm font-medium">Email body</label>
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={16} className="font-mono text-sm leading-relaxed" />
                <p className="text-xs text-muted-foreground">Lines starting with • or - become a bulleted list.</p>
            </div>
        </div>
    );
}
