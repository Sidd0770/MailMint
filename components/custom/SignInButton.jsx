"use client";
import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

function GoogleIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
        </svg>
    );
}

// Starts the server-side Google OAuth flow (NextAuth). After Google redirects
// back, the session lives in an HttpOnly cookie the browser JS can't read.
export function SignInButton({ Messege, label, variant, className, callbackUrl }) {
    const [loading, setLoading] = useState(false);
    return (
        <Button
            variant={variant}
            className={className}
            disabled={loading}
            onClick={() => {
                setLoading(true);
                signIn("google", { callbackUrl: callbackUrl || "/jobs" });
            }}
        >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
            {label || Messege || "Sign in with Google"}
        </Button>
    );
}
