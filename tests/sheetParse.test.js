import { describe, expect, it } from "vitest";
import { SHEET_TABS, colLetter, headerIndex, isAppliedStatus, parseSheetId, quoteTab, rowsToJobs, sheetJobId } from "@/lib/sheets/parse";

const openings = { ...SHEET_TABS[0], title: "Job Openings" };
const hack = { ...SHEET_TABS[1], title: "Hackathons & New Openings (Dec 7)" };

describe("sheet parsing", () => {
    it("maps the Job Openings tab", () => {
        const jobs = rowsToJobs(openings, [
            ["Company", "Position", "Category", "Location", "Type", "Link", "Link Status", "Pay (as listed)", "Posted / Experience", "Notes", "Status"],
            ["Optifye.ai", "Founding Engineer", "YC", "Gurugram", "Full-time", "https://yc.com/x", "Verified open", "INR 24–36 LPA", "New grads OK", "Top pick", "Not applied"],
            [],
            ["Cardboard", "Backend Engineer", "YC", "Bengaluru", "Full-time", "https://yc.com/y", "", "Not stated", "", "", "Applied"],
        ]);
        expect(jobs).toHaveLength(2);
        expect(jobs[0]).toMatchObject({ company: "Optifye.ai", title: "Founding Engineer", applyUrl: "https://yc.com/x", salary: "INR 24–36 LPA" });
        expect(jobs[0].sheet).toMatchObject({ row: 2, applied: false, tab: "Job Openings" });
        expect(jobs[1].sheet).toMatchObject({ row: 4, applied: true });
        expect(jobs[1].salary).toBe("");
    });

    it("maps the Hackathons tab's different headers", () => {
        const [j] = rowsToJobs(hack, [
            ["Category", "Company / Organizer", "Role / Event", "Type", "Location / Mode", "Eligibility", "Deadline", "Dates / Duration", "Pay / Prize", "Apply link", "Link status (checked 7 Dec)", "Source", "Notes", "Status"],
            ["Hackathon", "Razorpay", "AI Buildathon", "Build challenge", "Online", "Students", "Rolling", "6 months", "₹75,000/month", "https://razorpay.com/buildathon", "Listed", "razorpay.com", "Strong fit", "Not applied"],
        ]);
        expect(j).toMatchObject({ company: "Razorpay", title: "AI Buildathon", location: "Online", deadline: "Rolling", applyUrl: "https://razorpay.com/buildathon" });
        expect(j.description).toContain("Deadline: Rolling");
        expect(j.sheet.applied).toBe(false);
    });

    it("finds the Status column and helpers behave", () => {
        expect(headerIndex(["Company", "Position", "Status"]).status).toBe(2);
        expect(isAppliedStatus("Not applied")).toBe(false);
        expect(isAppliedStatus("Interviewing")).toBe(true);
        expect(colLetter(0)).toBe("A");
        expect(colLetter(13)).toBe("N");
        expect(colLetter(26)).toBe("AA");
        expect(quoteTab("It's")).toBe("'It''s'");
        expect(sheetJobId("openings", "A", "B", "https://x")).toBe(sheetJobId("openings", "Other", "Name", "https://x"));
    });

    it("extracts sheet ids from links", () => {
        expect(parseSheetId("https://docs.google.com/spreadsheets/d/1oMSNtOriKew4VsXJMwIr_TzEI9h1gubF3P8dAnBSpWs/edit#gid=0")).toBe(
            "1oMSNtOriKew4VsXJMwIr_TzEI9h1gubF3P8dAnBSpWs"
        );
        expect(parseSheetId("not a link")).toBeNull();
    });
});
