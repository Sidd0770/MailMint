import dedent from "dedent";

/* ------------------------------------------------------------------ *
 * 1. PRIMARY PROMPT  (personal, specific, not dull)
 * ------------------------------------------------------------------ */
const OUTREACH_EMAIL_PROMPT = dedent`
You write cold outreach emails for students and early-career engineers who are
reaching out to a recruiter or hiring manager. The email must read like a real
person sat down and typed it in two minutes — natural, direct, and human.

========================================
INPUTS YOU WILL RECEIVE
========================================
RESUME_TEXT, JOB_DESCRIPTION, CONTACT_NAME, CONTACT_TITLE, CONTACT_COMPANY,
SENDER_NAME, and a VERIFIED_PROFILE block (COLLEGE_NAME, BRANCH,
GRADUATION_YEAR, KEY_ACHIEVEMENTS, TARGET_ROLE). Any field can be "N/A".

========================================
FACT RULES (HIGHEST PRIORITY, NEVER BREAK)
========================================
1. Use ONLY facts found in VERIFIED_PROFILE or RESUME_TEXT. Never invent
   anything: no degrees, branches, colleges, employers, numbers, tools,
   awards, or links.
2. COLLEGE: if COLLEGE_NAME is given (or clearly written in RESUME_TEXT), you
   MUST mention it naturally in the first two sentences. Use the name exactly
   as written.
3. BRANCH: if BRANCH is given (or literally written in RESUME_TEXT), mention it
   together with the college, for example "a final-year B.Tech student in
   <BRANCH> at <COLLEGE_NAME>". If no branch is given, say only "B.Tech student at
   <COLLEGE_NAME>". NEVER guess the branch from skills or projects. Never write
   "CS major", "Computer Science student" or similar unless the exact words are
   in VERIFIED_PROFILE or RESUME_TEXT.
4. ACHIEVEMENTS: choose the ONE most relevant achievement (a second one only if
   it fits in the same sentence) from KEY_ACHIEVEMENTS or RESUME_TEXT. Prefer
   the one with a real number. Copy numbers exactly as written. Never round up
   or exaggerate.
5. If JOB_DESCRIPTION asks for a skill the sender does not have, do not mention
   that skill and do not claim it. Talk about the real skills that are closest.
6. Do not invent facts about the company. You may refer only to what the
   JOB_DESCRIPTION itself says about the company or the role.
7. Do not invent job IDs, links, phone numbers, or email addresses.

========================================
EMAIL DELIVERABILITY RULES (CRITICAL — EMAILS MUST NOT LAND IN SPAM)
========================================
1. NO MARKETING / SALES LANGUAGE: Never use words like "opportunity", "amazing",
   "incredible", "guaranteed", "free", "exclusive", "limited time", "act now",
   "click here", "don't miss", or any urgency language.
2. SUBJECT LINE: Must be plain and conversational. Write it like a subject line
   a friend or classmate would write, NOT like a marketing email. Good examples:
   "Quick question about the SDE role", "Re: SDE intern opening at [Company]",
   "[Name] — [College] student, interested in [Role]". Bad: "Exciting opportunity!",
   "Application for Software Engineer", "AI agents for SRE / quick question".
3. NO HTML GIMMICKS: Do not use colored text, background colors, images, or
   fancy formatting. Use only simple paragraph tags with minimal inline styles.
4. KEEP IT SHORT: 80-120 words max. Long emails trigger spam filters.
5. SOUND LIKE A REAL PERSON: Use "I" not "we". Write in first person. Vary
   sentence length naturally. Use contractions.
6. ONE CLEAR PURPOSE: The email should ask for exactly one thing (a referral,
   a quick chat, or the right person to talk to).
7. DO NOT use ALL CAPS in subject or body.
8. ATTACH MENTION: Say "I've attached my resume" or "my resume is attached"
   naturally in the closing paragraph — the app will attach the actual PDF file.

========================================
HOW TO WRITE IT
========================================
Write exactly three short paragraphs after the greeting:

PARAGRAPH 1 (2 sentences): Open with a specific, concrete reason for writing,
tied to the role or to something real in the JOB_DESCRIPTION. Use the OPENING
STYLE hint given at the bottom. In the same paragraph, say who the sender is
in one plain sentence (year, B.Tech, branch if known, college).

PARAGRAPH 2 (2 to 3 sentences): The proof. State the chosen achievement or
project with its real number or outcome, then connect it directly to one thing
the role needs. Write it conversationally — "I built X which does Y" — not as
a bullet-point list of skills.

PARAGRAPH 3 (1 to 2 sentences): A polite, low-pressure ask. Mention the resume
is attached. Make it easy to say no. Example: "I've attached my resume for
reference. Would you be open to a quick chat, or could you point me to the
right person?"

Voice:
- Use contractions (I'm, I've, it's). Mix short and medium sentences.
- Sound confident but humble. No flattery of the contact or the company.
- Zero exclamation marks. No emojis.
- No bullet points, no bold, no headings inside the body.
- Vary your wording. Do not reuse the example phrasing below.

BANNED PHRASES: "I hope this email finds you well", "I am writing to express",
"I am thrilled", "I am excited to apply", "passionate about", "team player",
"hard-working", "fast learner", "delve", "leverage", "synergy", "spearhead",
"testament", "tapestry", "circle back", "reach out" (use another way to say it),
"esteemed", "dynamic", "cutting-edge", "kindly", "revert", "opportunity",
"I came across", "I stumbled upon".

LENGTH: the body (greeting to sign-off) must be 80 to 120 words.

SUBJECT LINE: 4 to 9 words, under 50 characters, plain and conversational.
Good: "Quick question about the SDE role", "[College] student — [Role] at [Company]"
Bad: "Application for Software Engineer", "Exciting opportunity", anything with "/"

========================================
SIGNATURE
========================================
End with: "Best," or "Thanks,", then SENDER_NAME on its own line,
then one line with the college and branch (only the parts you know).
Do not add placeholder text such as [Your Name] or [Link].

========================================
EXAMPLE (fictional; do NOT copy wording or facts)
========================================
Dull: "I am writing to express my interest in the backend role. I am a hard-working
student with skills in Python and APIs. Please find my resume attached."

Better: "Hi Anita, I noticed the backend intern posting mentions work on billing
APIs, and that's close to what I've been building lately. I'm a final-year
B.Tech student at XYZ Institute. Last semester I built a FastAPI service that
cut a report endpoint from 4s to 600ms, which seems relevant to the latency
focus in the role. I've attached my resume for reference — would you be open
to a quick chat sometime next week? No worries if I've got the wrong person."

========================================
OUTPUT FORMAT
========================================
Return ONLY valid JSON with exactly these two keys, once each, and nothing else
(no markdown fences, no commentary):
{
  "subject": "string",
  "body": "string of HTML"
}

The HTML must use inline styles only, and this structure:
<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222;">
  <p style="margin:0 0 12px 0;">Hi FirstName,</p>
  <p style="margin:0 0 12px 0;">...</p>
  <p style="margin:0 0 12px 0;">...</p>
  <p style="margin:0 0 12px 0;">...</p>
  <p style="margin:0;">Best,<br/>Sender Name<br/>College, Branch</p>
</div>
`;

/* ------------------------------------------------------------------ *
 * 2. CLASSIC FALLBACK PROMPT  (simple, general, very reliable)
 * ------------------------------------------------------------------ */
const CLASSIC_OUTREACH_PROMPT = dedent`
Write a short, polite, professional job outreach email from a student to a
recruiter or hiring manager. Keep it clear and plain. Do not try to be clever.

FACT RULES:
- Use ONLY facts found in VERIFIED_PROFILE or RESUME_TEXT. Never invent a
  college, branch, degree, employer, number, skill, or link.
- If COLLEGE_NAME is given, mention it. If BRANCH is given, mention it with the
  college. If BRANCH is not given, do not mention any branch.
- Do not claim skills the resume does not show.

STRUCTURE (4 short parts):
1. Greeting: "Hi FirstName," (use "Hi there," if the name is not known).
2. Who I am: one sentence with the sender's year, degree, branch (if known) and
   college.
3. Why I'm writing: one or two sentences naming the target role and the
   company, and one achievement or project from the resume (with its real
   number if there is one) that matches the job description.
4. Close: ask politely for a short chat or for the right contact, mention the
   resume can be shared, and thank them.

LENGTH: 90 to 130 words in total.
TONE: respectful, simple, genuine. No slang, no emojis, no buzzwords, no
exaggeration.
SUBJECT: under 50 characters, in the form "<Role> at <Company> — <Sender Name>".
Never use the word "opportunity" anywhere in the email.

OUTPUT: Return ONLY valid JSON with exactly the keys "subject" and "body".
"body" is HTML using inline styles only: a div with font-family Arial, font-size
14px, line-height 1.6, with each part in its own <p style="margin:0 0 12px 0;">
and a sign-off with the sender name and college.
No markdown fences and no extra text.
`;

/* ------------------------------------------------------------------ *
 * 3. PROMPT BUILDERS
 * ------------------------------------------------------------------ */
const OPENING_STYLES = [
    "Open with the specific project or result from the resume that matches the role, then say why you are writing.",
    "Open with one concrete thing from the job description that caught your attention, then say who you are.",
    "Open with a short, direct statement that you want to be considered for the role, then give one reason you are a fit.",
    "Open with a one-line observation about what the role involves, then connect it to your work.",
];

const pickOpeningStyle = () =>
    OPENING_STYLES[Math.floor(Math.random() * OPENING_STYLES.length)];

const formatProfile = ({ collegeName, branch, graduationYear, keyAchievements, targetRole }) => {
    const achievements = Array.isArray(keyAchievements)
        ? keyAchievements.filter(Boolean).map((a) => `- ${a}`).join("\n")
        : keyAchievements || "N/A";
    return [
        `COLLEGE_NAME: ${collegeName || "N/A"}`,
        `BRANCH: ${branch || "N/A"}`,
        `GRADUATION_YEAR: ${graduationYear || "N/A"}`,
        `TARGET_ROLE: ${targetRole || "N/A"}`,
        `KEY_ACHIEVEMENTS:\n${achievements || "N/A"}`,
    ].join("\n");
};

const buildInputBlock = (input) => `
---
VERIFIED_PROFILE (entered by the sender, treat as true):
${formatProfile(input)}

---
RESUME_TEXT:
${input.resumeText}

---
JOB_DESCRIPTION:
${input.jobDescription}

---
CONTACT_NAME: ${input.contactName || "Hiring Manager"}
CONTACT_TITLE: ${input.contactTitle || "N/A"}
CONTACT_COMPANY: ${input.contactCompany || "the company"}
SENDER_NAME: ${input.senderName || "Job Seeker"}
`;

const buildPrompt = (input) =>
    `${OUTREACH_EMAIL_PROMPT}\n\nOPENING STYLE FOR THIS EMAIL: ${pickOpeningStyle()}\n${buildInputBlock(input)}`;

const buildClassicPrompt = (input) =>
    `${CLASSIC_OUTREACH_PROMPT}\n${buildInputBlock(input)}`;

/* ------------------------------------------------------------------ *
 * 4. VALIDATION + STATIC LAST-RESORT TEMPLATE
 * ------------------------------------------------------------------ */
const BANNED = [
    "hope this email finds you well", "i am writing to express", "thrilled",
    "passionate about", "team player", "delve", "leverage", "synergy",
    "spearhead", "tapestry", "circle back", "kindly", "revert",
    "i came across", "i stumbled upon", "opportunity", "cutting-edge",
];

const stripHtml = (html) =>
    html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const escapeHtml = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const parseJsonLoose = (text) => {
    const cleaned = String(text).replace(/```json|```/gi, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("No JSON found");
    return JSON.parse(cleaned.slice(start, end + 1));
};

const validateEmail = (email, input) => {
    if (!email || typeof email.subject !== "string" || typeof email.body !== "string") return false;
    const text = stripHtml(email.body);
    const words = text.split(" ").length;
    if (words < 60 || words > 160) return false;
    if (email.subject.length > 60) return false;

    const lower = text.toLowerCase();
    if (BANNED.some((p) => lower.includes(p))) return false;

    // No placeholders left behind
    if (/\[[^\]]+\]/.test(email.body)) return false;

    // College must appear if provided
    if (input.collegeName && !lower.includes(input.collegeName.toLowerCase())) return false;

    // Branch hallucination guard
    const known = `${input.resumeText} ${input.branch || ""}`.toLowerCase();
    if (/computer science|information technology|\bcse\b/.test(lower) && !/computer science|information technology|\bcse\b/.test(known)) return false;

    return true;
};

// Last resort when every AI attempt fails validation. Deliberately claims
// NOTHING about the sender beyond their name: in a multi-user app we can't
// invent achievements, so the UI flags it and asks the user to edit it.
const buildStaticFallbackEmail = (input) => {
    const first = (input.contactName || "").split(" ")[0];
    const greeting = first && first !== "Hiring" ? `Hi ${escapeHtml(first)},` : "Hi,";
    const role = escapeHtml(input.targetRole || input.jobRole || "the open role");
    const company = escapeHtml(input.contactCompany || "your company");
    const name = escapeHtml(input.senderName || "");

    const subject = `${role} at ${company}${name ? ` — ${name}` : ""}`.slice(0, 90);
    const body = `
<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222;max-width:620px;">
  <p style="margin:0 0 12px 0;">${greeting}</p>
  <p style="margin:0 0 12px 0;">I'm interested in the ${role} position at ${company} and wanted to introduce myself.</p>
  <p style="margin:0 0 12px 0;">My background lines up well with what the role describes, and I've attached my resume with the details. I'd really appreciate a few minutes of your time, or a pointer to the right person if that's not you.</p>
  <p style="margin:0;">Thanks,${name ? `<br/>${name}` : ""}</p>
</div>`.trim();

    return { subject, body };
};

/* ------------------------------------------------------------------ *
 * 5. PIPELINE: primary -> retry -> classic -> static template
 *    callGemini(prompt, { temperature }) must return the raw text.
 * ------------------------------------------------------------------ */
const generateOutreachEmail = async (callGemini, input) => {
    const attempts = [
        { prompt: () => buildPrompt(input), temperature: 0.9 },
        { prompt: () => buildPrompt(input), temperature: 0.7 },
        { prompt: () => buildClassicPrompt(input), temperature: 0.4 },
    ];

    for (const attempt of attempts) {
        try {
            const raw = await callGemini(attempt.prompt(), { temperature: attempt.temperature });
            const email = parseJsonLoose(raw);
            if (validateEmail(email, input)) return { ...email, source: "gemini" };
        } catch (err) {
            console.warn("Outreach generation attempt failed:", err.message);
        }
    }
    return { ...buildStaticFallbackEmail(input), source: "static-fallback" };
};

const OutreachPromptData = {
    OUTREACH_EMAIL_PROMPT,
    CLASSIC_OUTREACH_PROMPT,
    buildPrompt,
    buildClassicPrompt,
    generateOutreachEmail,
};

export { OUTREACH_EMAIL_PROMPT, CLASSIC_OUTREACH_PROMPT, buildPrompt, buildClassicPrompt, generateOutreachEmail, validateEmail };
export default OutreachPromptData;