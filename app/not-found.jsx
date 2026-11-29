import Link from "next/link";

export default function NotFound() {
    return (
        <main className="min-h-[70vh] grid place-items-center px-4">
            <div className="text-center space-y-3">
                <p className="text-sm font-mono text-primary">404</p>
                <h1 className="text-2xl font-bold">Page not found</h1>
                <Link href="/" className="text-primary underline underline-offset-2">Back to home</Link>
            </div>
        </main>
    );
}
