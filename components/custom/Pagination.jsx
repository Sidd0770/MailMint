"use client";
import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// Page numbers with ellipses: 1 … 4 5 6 … 12
function pageList(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = new Set([1, total, current - 1, current, current + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const out = [];
    sorted.forEach((p, i) => {
        if (i > 0 && p - sorted[i - 1] > 1) out.push("…" + p);
        out.push(p);
    });
    return out;
}

export default function Pagination({ page, totalItems, pageSize, onPageChange }) {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (totalItems <= pageSize) return null;

    const from = (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, totalItems);

    return (
        <nav className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2" aria-label="Job results pages">
            <p className="text-xs text-muted-foreground">
                Showing <span className="font-medium text-foreground">{from}–{to}</span> of {totalItems}
            </p>
            <div className="flex items-center gap-1">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(page - 1)}
                    disabled={page <= 1}
                    aria-label="Previous page"
                >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="hidden sm:inline">Prev</span>
                </Button>
                {pageList(page, totalPages).map((p) =>
                    typeof p === "string" ? (
                        <span key={p} className="px-1.5 text-muted-foreground text-sm select-none">
                            …
                        </span>
                    ) : (
                        <Button
                            key={p}
                            variant={p === page ? "default" : "ghost"}
                            size="sm"
                            className="min-w-8 px-2"
                            onClick={() => onPageChange(p)}
                            aria-current={p === page ? "page" : undefined}
                        >
                            {p}
                        </Button>
                    )
                )}
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(page + 1)}
                    disabled={page >= totalPages}
                    aria-label="Next page"
                >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </nav>
    );
}
