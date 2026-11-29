// Whitelist of tracker fields accepted from the browser (everything as strings).
const FIELDS = ["company", "role", "contactName", "contactEmail", "dateApplied", "source", "status", "notes", "jobUrl", "jobId"];

export const pickFields = (body = {}) =>
    Object.fromEntries(
        FIELDS.filter((f) => body[f] !== undefined && body[f] !== null).map((f) => [f, String(body[f]).slice(0, 5000)])
    );
