"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon, Rocket, Briefcase, FileSpreadsheet, LayoutTemplate, LogOut, Settings, Sheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignInButton } from "@/components/custom/SignInButton";
import { useUserDetail, useTheme } from "@/app/provider";
import { cn } from "@/lib/utils";

const NAV = [
    { href: "/jobs", label: "Jobs", icon: Briefcase },
    { href: "/sheet", label: "My Sheet", icon: Sheet },
    { href: "/outreach", label: "Outreach", icon: Rocket },
    { href: "/applications", label: "Applications", icon: FileSpreadsheet },
    { href: "/dashboard", label: "Templates", icon: LayoutTemplate },
];

export function Logo({ href = "/" }) {
    return (
        <Link href={href} className="flex items-center gap-2.5 shrink-0" aria-label="MailMint home">
            <Image src="/logo.svg" alt="" width={34} height={34} className="rounded-md" priority />
            <span className="text-lg font-bold tracking-tight">
                Mail<span className="text-primary">Mint</span>
            </span>
        </Link>
    );
}

function UserMenu({ user, onSignOut }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return;
        const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, [open]);

    const initial = (user.name || user.email || "?").charAt(0).toUpperCase();

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={() => setOpen((o) => !o)}
                className="flex items-center rounded-full ring-offset-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                aria-label="Account menu"
                aria-expanded={open}
            >
                {user.picture ? (
                    <Image src={user.picture} alt="" width={34} height={34} className="rounded-full" />
                ) : (
                    <span className="h-[34px] w-[34px] rounded-full bg-primary text-white grid place-items-center text-sm font-semibold">
                        {initial}
                    </span>
                )}
            </button>
            {open && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border bg-popover text-popover-foreground shadow-lg p-1.5 z-50">
                    <div className="px-3 py-2">
                        <p className="text-sm font-medium truncate">{user.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    </div>
                    <div className="h-px bg-border my-1" />
                    <Link
                        href="/settings"
                        onClick={() => setOpen(false)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted"
                    >
                        <Settings className="h-4 w-4" /> Settings
                    </Link>
                    <button
                        onClick={() => {
                            setOpen(false);
                            onSignOut();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted text-left"
                    >
                        <LogOut className="h-4 w-4" /> Sign out
                    </button>
                </div>
            )}
        </div>
    );
}

export const Header = () => {
    const { userDetail, setUserDetail, status } = useUserDetail();
    const { theme, setTheme } = useTheme();
    const pathname = usePathname();

    return (
        <header
            className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60"
        >
            <div className="mx-auto max-w-7xl flex items-center justify-between gap-4 h-16 px-4 sm:px-6">
                <Logo />

                {userDetail?.email && <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Main">
                    {NAV.map(({ href, label, icon: Icon }) => {
                        const active = pathname === href || pathname?.startsWith(href + "/");
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                                    active
                                        ? "bg-primary/10 text-primary"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                            >
                                <Icon className="h-4 w-4" />
                                <span className="hidden md:inline">{label}</span>
                            </Link>
                        );
                    })}
                </nav>}

                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                    >
                        {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </Button>
                    {userDetail?.email ? (
                        <UserMenu user={userDetail} onSignOut={() => setUserDetail(null)} />
                    ) : status === "loading" ? (
                        <span className="h-[34px] w-[34px] rounded-full bg-muted animate-pulse" />
                    ) : (
                        <SignInButton label="Sign in" />
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
