"use client";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Users, Plus, Trash2, Upload, UserPlus } from "lucide-react";

export default function ContactsFetcher({
    contacts,
    setContacts,
    pendingContact,
    setPendingContact,
}) {
    const [showManual, setShowManual] = useState(true);
    const [localContact, setLocalContact] = useState({
        name: "",
        email: "",
        title: "",
        company: "",
    });

    const activeContact = pendingContact ?? localContact;
    const updateActiveContact = setPendingContact ?? setLocalContact;

    const [csvText, setCsvText] = useState("");
    const [showCsv, setShowCsv] = useState(false);

    const addContact = () => {
        if (!activeContact.email?.trim() || !activeContact.name?.trim()) return;

        const emailClean = activeContact.email.trim().toLowerCase();
        // Check for duplicate email
        if (contacts.some((c) => c.email.toLowerCase() === emailClean)) {
            alert("This email is already in the list");
            return;
        }

        setContacts([
            ...contacts,
            {
                id: Date.now(),
                name: activeContact.name.trim(),
                email: activeContact.email.trim(),
                title: activeContact.title?.trim() || "",
                company: activeContact.company?.trim() || "",
            },
        ]);
        updateActiveContact({ name: "", email: "", title: "", company: "" });
    };

    const removeContact = (id) => {
        setContacts(contacts.filter((c) => c.id !== id));
    };

    const parseCsv = () => {
        if (!csvText.trim()) return;

        const lines = csvText.trim().split("\n");
        const newContacts = [];

        for (const line of lines) {
            const parts = line.split(",").map((p) => p.trim());
            if (parts.length >= 2) {
                const email = parts.find((p) => p.includes("@")) || parts[1];
                const name = parts[0];
                const title = parts.length > 2 ? parts[2] : "";
                const company = parts.length > 3 ? parts[3] : "";

                if (email && name && !contacts.some((c) => c.email.toLowerCase() === email.toLowerCase())) {
                    newContacts.push({
                        id: Date.now() + Math.random(),
                        name,
                        email,
                        title,
                        company,
                    });
                }
            }
        }

        if (newContacts.length > 0) {
            setContacts([...contacts, ...newContacts]);
            setCsvText("");
            setShowCsv(false);
        }
    };

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Step 3: Add Contacts
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
                Add people you want to reach out to. You can paste contacts from Apollo.io or add them manually.
            </p>

            {/* Action Buttons */}
            <div className="flex gap-3 flex-wrap">
                <Button
                    variant={showManual ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setShowManual(!showManual); setShowCsv(false); }}
                >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Add Manually
                </Button>
                <Button
                    variant={showCsv ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setShowCsv(!showCsv); setShowManual(false); }}
                >
                    <Upload className="h-4 w-4 mr-2" />
                    Paste CSV / Bulk
                </Button>
            </div>

            {/* Manual Add Form */}
            {showManual && (
                <div className="border rounded-xl p-4 space-y-3 bg-gray-50 dark:bg-gray-800/50">
                    <div className="grid grid-cols-2 gap-3">
                        <Input
                            placeholder="Full Name *"
                            value={activeContact.name}
                            onChange={(e) => updateActiveContact({ ...activeContact, name: e.target.value })}
                        />
                        <Input
                            placeholder="Email Address *"
                            type="email"
                            value={activeContact.email}
                            onChange={(e) => updateActiveContact({ ...activeContact, email: e.target.value })}
                        />
                        <Input
                            placeholder="Job Title (optional)"
                            value={activeContact.title}
                            onChange={(e) => updateActiveContact({ ...activeContact, title: e.target.value })}
                        />
                        <Input
                            placeholder="Company (optional)"
                            value={activeContact.company}
                            onChange={(e) => updateActiveContact({ ...activeContact, company: e.target.value })}
                        />
                    </div>
                    <div className="flex items-center justify-between">
                        <Button
                            size="sm"
                            onClick={addContact}
                            disabled={!activeContact.name?.trim() || !activeContact.email?.trim()}
                        >
                            <Plus className="h-4 w-4 mr-1" />
                            Add Contact
                        </Button>
                        {activeContact.name?.trim() && activeContact.email?.trim() && (
                            <p className="text-xs text-primary font-medium">
                                Ready to add or continue to Next →
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* CSV Bulk Paste */}
            {showCsv && (
                <div className="border rounded-xl p-4 space-y-3 bg-gray-50 dark:bg-gray-800/50">
                    <p className="text-xs text-gray-500">
                        Paste contacts in CSV format: <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">Name, Email, Title, Company</code> (one per line)
                    </p>
                    <Textarea
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        placeholder={`John Doe, john@google.com, Engineering Manager, Google\nJane Smith, jane@meta.com, Tech Lead, Meta`}
                        rows={5}
                        className="font-mono text-sm"
                    />
                    <Button size="sm" onClick={parseCsv} disabled={!csvText.trim()}>
                        Import Contacts
                    </Button>
                </div>
            )}

            {/* Contacts List */}
            {contacts.length > 0 && (
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <p className="text-sm font-medium">
                            {contacts.length} contact{contacts.length !== 1 ? "s" : ""} added
                        </p>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500 text-xs"
                            onClick={() => setContacts([])}
                        >
                            Clear All
                        </Button>
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-2">
                        {contacts.map((contact) => (
                            <div
                                key={contact.id}
                                className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 border rounded-lg"
                            >
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-sm truncate">{contact.name}</p>
                                    <p className="text-xs text-gray-500 truncate">
                                        {contact.email}
                                        {contact.title && ` • ${contact.title}`}
                                        {contact.company && ` @ ${contact.company}`}
                                    </p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeContact(contact.id)}
                                    className="text-red-400 hover:text-red-600 ml-2 shrink-0"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
