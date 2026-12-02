"use client";

// Last-resort boundary for errors in the root layout itself.
export default function GlobalError({ reset }) {
    return (
        <html lang="en">
            <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
                <div style={{ textAlign: "center", maxWidth: 420, padding: 16 }}>
                    <h1 style={{ fontSize: 24 }}>MailMint couldn’t load</h1>
                    <p style={{ color: "#666" }}>Something went wrong while starting the app.</p>
                    <button onClick={() => reset()} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #ccc", cursor: "pointer" }}>
                        Try again
                    </button>
                </div>
            </body>
        </html>
    );
}
