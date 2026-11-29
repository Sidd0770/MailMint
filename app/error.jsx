"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// Shown when a page throws. Details go to the console, not the screen.
export default function Error({ error, reset }) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <main className="min-h-[70vh] grid place-items-center px-4">
            <div className="max-w-md text-center space-y-4">
                <h1 className="text-2xl font-bold">Something went wrong</h1>
                <p className="text-muted-foreground">This page hit an error. Try again, or go back to the home page.</p>
                <div className="flex justify-center gap-2">
                    <Button onClick={() => reset()}>Try again</Button>
                    <Link href="/">
                        <Button variant="outline">Home</Button>
                    </Link>
                </div>
            </div>
        </main>
    );
}
