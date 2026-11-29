import { Suspense } from "react";
import SignInCard from "./SignInCard";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
    return (
        <main className="min-h-screen grid place-items-center px-4 bg-gradient-to-b from-primary/5 to-background">
            <Suspense>
                <SignInCard />
            </Suspense>
        </main>
    );
}
