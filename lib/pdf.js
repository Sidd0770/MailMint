import "server-only";

// Extract text from a PDF buffer. Handles both pdf-parse v1 and v2 API shapes.
export async function extractPdfText(buffer) {
    const mod = await import("pdf-parse");

    if (typeof mod.PDFParse === "function") {
        const parser = new mod.PDFParse({ data: buffer });
        try {
            const result = await parser.getText();
            return { text: result.text?.trim() || "", pages: result.total || result.pages?.length || 1 };
        } finally {
            await parser.destroy();
        }
    }

    const fn = typeof mod.default === "function" ? mod.default : typeof mod === "function" ? mod : null;
    if (!fn) throw new Error("Unable to initialize PDF parser from installed package.");
    const data = await fn(buffer);
    return { text: data.text?.trim() || "", pages: data.numpages || 1 };
}
