// Pure helpers shared by Next.js routes and the Convex email sender.

const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

export function isValidEmail(value) {
    return typeof value === "string" && EMAIL_RE.test(value.trim());
}

export function htmlToPlainText(html) {
    if (!html) return "";
    return html
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n\n")
        .replace(/<\/li>/gi, "\n")
        .replace(/<li[^>]*>/gi, "• ")
        .replace(/<\/div>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/** Display name for the From header, without characters that could break the header. */
export function cleanDisplayName(name, fallback) {
    const cleaned = String(name || "").replace(/[\r\n"<>]/g, "").trim().slice(0, 80);
    return cleaned || fallback;
}

/** Errors worth retrying (network / temporary SMTP), vs. permanent ones (bad auth, bad address). */
export function isTransientSmtpError(err) {
    const code = Number(err?.responseCode);
    if (code >= 500 && code < 600) return false; // permanent SMTP failure
    if (/EAUTH|Invalid login|Username and Password not accepted/i.test(`${err?.code} ${err?.message}`)) return false;
    return true;
}
