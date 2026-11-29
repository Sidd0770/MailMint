// Tiny dependency-free toast. notify(message, "success" | "error" | "info")
// Leading emoji in messages are stripped; the variant colour carries the meaning.

let container;

const VARIANTS = {
    info: { bg: "#111827", border: "#374151" },
    success: { bg: "#065f46", border: "#047857" },
    error: { bg: "#991b1b", border: "#b91c1c" },
};

function guessVariant(message) {
    if (/^\s*(❌|⚠️|error|failed)/i.test(message)) return "error";
    if (/^\s*(✅|🎉|🎯)/.test(message)) return "success";
    return "info";
}

export function notify(message, variant) {
    const text = String(message ?? "");
    if (typeof window === "undefined") {
        console.log(text);
        return;
    }

    const kind = VARIANTS[variant] ? variant : guessVariant(text);
    const colors = VARIANTS[kind];

    if (!container) {
        container = document.createElement("div");
        container.setAttribute("aria-live", "polite");
        Object.assign(container.style, {
            position: "fixed",
            bottom: "1.25rem",
            right: "1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
            zIndex: "9999",
            maxWidth: "min(380px, calc(100vw - 2.5rem))",
        });
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.setAttribute("role", kind === "error" ? "alert" : "status");
    toast.textContent = text.replace(/^[\s\p{Extended_Pictographic}️]+/u, "");
    Object.assign(toast.style, {
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        color: "#fff",
        padding: "0.7rem 1rem",
        borderRadius: "0.6rem",
        fontSize: "0.875rem",
        lineHeight: "1.35",
        boxShadow: "0 10px 25px -5px rgba(0,0,0,0.25)",
        opacity: "0",
        transform: "translateY(6px)",
        transition: "opacity 0.2s ease, transform 0.2s ease",
        cursor: "pointer",
    });

    const dismiss = () => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(6px)";
        setTimeout(() => {
            toast.remove();
            if (container && !container.childElementCount) {
                container.remove();
                container = null;
            }
        }, 220);
    };

    toast.addEventListener("click", dismiss, { once: true });
    container.appendChild(toast);
    requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateY(0)";
    });
    setTimeout(dismiss, kind === "error" ? 6000 : 3500);
}
