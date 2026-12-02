import Link from "next/link";

export const metadata = {
    title: "Terms of Service",
    description: "The terms that govern your use of MailMint.",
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

export default function TermsPage() {
    return (
        <main className="min-h-screen bg-gradient-to-b from-primary/5 to-background px-4 py-12">
            <article className="mx-auto max-w-3xl space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold">MailMint Terms of Service</h1>
                    <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
                    <p className="text-muted-foreground leading-relaxed">
                        These Terms of Service (&quot;Terms&quot;) govern your use of MailMint (&quot;the app&quot;,
                        &quot;we&quot;). By signing in or using the app, you agree to these Terms. If you do not agree,
                        do not use MailMint.
                    </p>
                </header>

                <Section title="1. The service">
                    <p>
                        MailMint lets you design email templates, generate email content with AI, find and rank job
                        listings against your resume, send outreach emails from your own Gmail account, and track your
                        job applications.
                    </p>
                </Section>

                <Section title="2. Your account">
                    <ul className="list-disc pl-6 space-y-1">
                        <li>You sign in with a Google account and must provide accurate information.</li>
                        <li>You are responsible for all activity under your account and for keeping it secure.</li>
                        <li>
                            You supply your own Gemini API key and Gmail App Password. You are responsible for any usage,
                            costs or limits that apply to them under Google&apos;s terms.
                        </li>
                    </ul>
                </Section>

                <Section title="3. Acceptable use">
                    <p>You agree not to use MailMint to:</p>
                    <ul className="list-disc pl-6 space-y-1">
                        <li>Send spam, unsolicited bulk email, or messages that violate anti-spam laws (such as CAN-SPAM or GDPR)</li>
                        <li>Send content that is unlawful, harassing, deceptive, defamatory or infringes anyone&apos;s rights</li>
                        <li>Impersonate any person or organisation, or misrepresent your identity</li>
                        <li>Attempt to access other users&apos; data, disrupt the service, or bypass its rate limits</li>
                        <li>Violate the Gmail Program Policies or the terms of any job board whose listings you view</li>
                    </ul>
                    <p>We may suspend or terminate accounts that break these rules.</p>
                </Section>

                <Section title="4. Your content">
                    <p>
                        You keep ownership of the templates, resumes, emails and other content you create or upload. You
                        grant MailMint a limited licence to store and process that content solely to provide the service
                        to you. You are responsible for the content you send and for having the right to contact its
                        recipients.
                    </p>
                </Section>

                <Section title="5. AI-generated content">
                    <p>
                        Content produced by AI may be inaccurate or inappropriate. Review every email before sending it.
                        Job match scores are estimates and are not a guarantee of suitability or outcome.
                    </p>
                </Section>

                <Section title="6. Third-party services">
                    <p>
                        MailMint relies on third-party services including Google (sign-in, Gemini, Gmail), Vercel and
                        Convex, and displays listings from external job boards. We are not responsible for those
                        services, their availability, or the accuracy of third-party job listings.
                    </p>
                </Section>

                <Section title="7. Privacy">
                    <p>
                        Our{" "}
                        <a href="/privacy" className="text-primary underline">Privacy Policy</a> explains what data we
                        collect and how we use it.
                    </p>
                </Section>

                <Section title="8. Disclaimer of warranties">
                    <p>
                        MailMint is provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any
                        kind, express or implied, including fitness for a particular purpose, uninterrupted availability,
                        or guaranteed email delivery.
                    </p>
                </Section>

                <Section title="9. Limitation of liability">
                    <p>
                        To the fullest extent permitted by law, MailMint and its developers are not liable for any
                        indirect, incidental, consequential or special damages, or for any loss of data, opportunities
                        or profits, arising from your use of the app.
                    </p>
                </Section>

                <Section title="10. Termination">
                    <p>
                        You may stop using MailMint at any time and revoke its access from{" "}
                        <a
                            href="https://myaccount.google.com/permissions"
                            className="text-primary underline"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            myaccount.google.com/permissions
                        </a>
                        . We may suspend or discontinue the service, or your access to it, at any time.
                    </p>
                </Section>

                <Section title="11. Changes to these Terms">
                    <p>
                        We may update these Terms from time to time. Changes will be posted on this page with a new
                        &quot;Last updated&quot; date. Continued use of the app means you accept the updated Terms.
                    </p>
                </Section>

                <Section title="12. Contact">
                    <p>
                        Questions about these Terms can be raised via the project&apos;s{" "}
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
