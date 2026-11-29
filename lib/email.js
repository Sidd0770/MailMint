// Email helpers for Next.js routes (sending itself uses the user's own Gmail;
// see lib/userCredentials.js and convex/emailSender.js).
export { isValidEmail, htmlToPlainText, cleanDisplayName } from "@/convex/lib/emailFormat";

// Vercel rejects request bodies over ~4.5MB; keep PDFs at or under 3MB.
export const MAX_RESUME_BYTES = 3 * 1024 * 1024;
