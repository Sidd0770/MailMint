import "server-only";

// Extract text from a PDF buffer with pdf-parse v2 (pdf.js under the hood).
//
// pdf.js expects browser globals (DOMMatrix, Path2D, ImageData) that don't exist
// in Node on Vercel ("DOMMatrix is not defined"). Importing `pdf-parse/worker`
// first installs them from @napi-rs/canvas and loads the pdf.js worker, which is
// the setup pdf-parse documents for Next.js on Vercel.
export async function extractPdfText(buffer) {
    const { CanvasFactory } = await import("pdf-parse/worker");
    const { PDFParse } = await import("pdf-parse");

    const parser = new PDFParse({ data: buffer, CanvasFactory });
    try {
        const result = await parser.getText();
        return { text: result.text?.trim() || "", pages: result.total || result.pages?.length || 1 };
    } finally {
        await parser.destroy();
    }
}
