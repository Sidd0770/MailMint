import "./globals.css";
import { Inter } from "next/font/google";
import Provider from "@/app/provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata = {
    title: {
        default: "MailMint — Job Search & Outreach",
        template: "%s · MailMint",
    },
    description: "Find jobs that match your resume, send personalised outreach, track applications and design email templates with AI.",
    robots: { index: false, follow: false }, // personal deployment, keep it out of search engines
    icons: { icon: "/favicon.ico" },
};

export const viewport = {
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#ffffff" },
        { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
    ],
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={inter.variable} suppressHydrationWarning>
            <body className="min-h-screen antialiased">
                <Provider>{children}</Provider>
            </body>
        </html>
    );
}
