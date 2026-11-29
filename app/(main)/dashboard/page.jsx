"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useUserDetail } from "@/app/provider";
import { Button } from "@/components/ui/button";
import EmailTemplateList from "@/components/custom/EmailTemplateList";

const Dashboard = () => {
    const { userDetail } = useUserDetail();

    return (
        <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Email templates</h1>
                    <p className="text-muted-foreground mt-1">
                        {userDetail?.name ? `Welcome back, ${userDetail.name.split(" ")[0]}.` : "Design and send HTML emails."}
                    </p>
                </div>
                <Link href="/dashboard/create">
                    <Button className="gap-2">
                        <Plus className="h-4 w-4" /> New template
                    </Button>
                </Link>
            </div>

            <EmailTemplateList />
        </main>
    );
};

export default Dashboard;
