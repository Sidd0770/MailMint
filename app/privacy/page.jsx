import Link from "next/link";

export const metadata = {
    title: "Privacy Policy",
    description: "How MailMint collects, uses and protects your data.",
};

const LAST_UPDATED = "December 1, 2026";

function Section({ title, children }) {
    return (
        <section className="space-y-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">{children}</div>
        </section>
    );
}

export default function PrivacyPage() {
    return (
        <main className="min-h-screen bg-gradient-to-b from-primary/5 to-background px-4 py-12">
            <article className="mx-auto max-w-3xl space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold">MailMint Privacy Policy</h1>
                    <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
                    <p className="text-muted-foreground leading-relaxed">
                        MailMint (&quot;we&quot;, &quot;the app&quot;) is an AI-assisted email builder and job outreach
                        tool. This policy explains what data MailMint accesses, how it is used, and the choices you
                        have.
                    </p>
                </header>

                <Section title="1. Google account data we access">
                    <p>
                        When you sign in with Google, MailMint requests only the basic scopes <code>openid</code>,{" "}
                        <code>email</code> and <code>profile</code>. From these we receive:
                    </p>
                    <ul className="list-disc pl-6 space-y-1">
                        <li>Your Google account ID (used as a stable identifier for your MailMint account)</li>
                        <li>Your email address and whether it is verified</li>
                        <li>Your name and profile picture</li>
                    </ul>
                    <p>
                        MailMint does <strong>not</strong> request access to read your Gmail inbox, contacts, Google
                        Drive, or any other Google service.
                    </p>
                </Section>

                <Section title="2. Data you provide">
                    <ul className="list-disc pl-6 space-y-1">
                        <li>
                            <strong>API credentials</strong> – your Gemini API key, Gmail App Password and (optionally) RapidAPI
                            key, used only to generate content, search job listings and send emails on your behalf. They are encrypted at rest (AES-GCM) and are
                            never shown back in full.
                        </li>
                        <li>
                            <strong>Resume</strong> – the text extracted from the resume you upload, used to rank job
                            listings and personalise outreach emails, and attached to emails when you choose to.
                        </li>
                        <li>
                            <strong>Email templates, campaigns and applications</strong> – the templates you design,
                            the recipients and content of emails you send, and the job applications you track.
                        </li>
                    </ul>
                </Section>

                <Section title="3. How we use your data">
                    <ul className="list-disc pl-6 space-y-1">
                        <li>To authenticate you and keep your data separate from other users</li>
                        <li>To generate email content and job match scores using Google Gemini, with your own API key</li>
                        <li>To send the emails you compose, from your own Gmail account via SMTP</li>
                        <li>To show your saved templates, campaigns and application history</li>
                    </ul>
                    <p>
                        We do not sell your data, use it for advertising, or share it with third parties except the
                        service providers needed to run the app (below).
                    </p>
                </Section>

                <Section title="4. Service providers">
                    <ul className="list-disc pl-6 space-y-1">
                        <li><strong>Vercel</strong> – hosts the web application</li>
                        <li><strong>Convex</strong> – stores your account, templates, resume text and history</li>
                        <li><strong>Google Gemini</strong> – processes prompts, job descriptions and resume text to generate content</li>
                        <li><strong>Gmail SMTP</strong> – delivers the emails you choose to send</li>
                        <li><strong>JSearch (RapidAPI)</strong> – if you add a key, receives your job search keywords and location</li>
                    </ul>
                </Section>

                <Section title="5. Google API Services User Data Policy">
                    <p>
                        MailMint&apos;s use of information received from Google APIs adheres to the{" "}
                        <a
                            href="https://developers.google.com/terms/api-services-user-data-policy"
                            className="text-primary underline"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Google API Services User Data Policy
                        </a>
                        , including the Limited Use requirements.
                    </p>
                </Section>

                <Section title="6. Data retention and deletion">
                    <p>
                        Your data is kept while your account is active. You can remove saved credentials and your resume
                        at any time from the Settings page, and delete templates and application records from within the
                        app. To have your account and all associated data deleted, contact us using the details below.
                    </p>
                    <p>
                        You can also revoke MailMint&apos;s access to your Google account at any time from{" "}
                        <a
                            href="https://myaccount.google.com/permissions"
                            className="text-primary underline"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            myaccount.google.com/permissions
                        </a>
                        .
                    </p>
                </Section>

                <Section title="7. Security">
                    <p>
                        All traffic is served over HTTPS. Sensitive credentials are encrypted before storage, and every
                        request is checked against your signed-in session so users can only access their own data.
                    </p>
                </Section>

                <Section title="8. Changes to this policy">
                    <p>
                        We may update this policy from time to time. Changes will be posted on this page with a new
                        &quot;Last updated&quot; date.
                    </p>
                </Section>

                <Section title="9. Contact">
                    <p>
                        Questions or deletion requests can be raised via the project&apos;s{" "}
                        <a
                            href="https://github.com/Sidd0770/MailMint/issues"
                            className="text-primary underline"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            GitHub issues page
                        </a>
                        .
                    </p>
                </Section>

                <footer className="pt-4 border-t text-sm">
                    <Link href="/" className="text-primary underline">← Back to MailMint</Link>
                </footer>
            </article>
        </main>
    );
}
