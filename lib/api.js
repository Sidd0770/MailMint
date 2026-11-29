// Browser-side fetch wrapper for our own API routes.
// Throws an Error with .status and .code (e.g. GEMINI_MISSING, GMAIL_MISSING,
// RATE_LIMITED, UNAUTHENTICATED) so pages can react appropriately.

export class ApiError extends Error {
    constructor(message, status, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

export async function apiFetch(path, { method = "GET", body, form, signal } = {}) {
    const init = { method, signal, headers: {} };
    if (form) init.body = form;
    else if (body !== undefined) {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
    }

    const res = await fetch(path, init);
    let data = null;
    try {
        data = await res.json();
    } catch {
        // non-JSON (e.g. platform error page)
    }

    if (res.status === 401 && typeof window !== "undefined") {
        window.location.href = `/signin?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
    }
    if (!res.ok || data?.success === false) {
        throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.code);
    }
    return data;
}

/** True when the error means "go to Settings and add a credential". */
export const needsSetup = (err) => ["GEMINI_MISSING", "GMAIL_MISSING", "RESUME_MISSING"].includes(err?.code);
