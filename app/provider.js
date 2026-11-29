"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import ScreenSizeContext from "../context/ScreenSizeContext";
import { DragDropLayoutContext } from "@/context/DragDropLayoutElement";
import { EmailTemplateContext } from "@/context/EmailTemplateContext";
import { SelectedElementContext } from "@/context/SelectedElement";
import { UserDetailContext } from "@/context/UserDetailContext";
import { HtmlCodeContext } from "@/context/HtmlCodeContext";
import { ThemeContext } from "@/context/ThemeContext";
import { apiFetch } from "@/lib/api";

// Profile from the server: { id, name, email, picture, credentials: {...}, resume }.
// Secrets never reach the browser; only "configured or not" + hints.
const MeContext = createContext({ me: null, loading: true, refresh: async () => {} });

function AppState({ children }) {
    const { data: session, status } = useSession();
    const [me, setMe] = useState(null);
    const [meLoading, setMeLoading] = useState(true);

    const refresh = useCallback(async () => {
        if (status !== "authenticated") {
            setMe(null);
            setMeLoading(status === "loading");
            return null;
        }
        try {
            const data = await apiFetch("/api/me");
            setMe(data.me);
            return data.me;
        } catch {
            setMe(null);
            return null;
        } finally {
            setMeLoading(false);
        }
    }, [status]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // Backwards-compatible shape for components that used the old localStorage user.
    const userDetail = useMemo(
        () =>
            session?.user
                ? { name: session.user.name, email: session.user.email, picture: session.user.image, id: session.user.id }
                : null,
        [session]
    );
    const userValue = useMemo(
        () => ({
            userDetail,
            status,
            setUserDetail: (v) => {
                if (!v) signOut({ callbackUrl: "/" });
            },
        }),
        [userDetail, status]
    );

    const [ScreenSize, setScreenSize] = useState("desktop");
    const [DragElementLayout, setDragElementLayout] = useState(null);
    const [SelectedElement, setSelectedElement] = useState();
    const [emailTemplate, setEmailTemplate] = useState([]);
    const [htmlCode, setHtmlCode] = useState("");
    const [theme, setTheme] = useState("light");

    useEffect(() => {
        try {
            const storedTheme = localStorage.getItem("theme");
            if (storedTheme === "dark" || storedTheme === "light") setTheme(storedTheme);
            // Legacy keys from the single-user version; user data now lives on the server.
            localStorage.removeItem("userDetail");
            localStorage.removeItem("emailTemplate");
        } catch {}
    }, []);

    useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        try {
            localStorage.setItem("theme", theme);
        } catch {}
    }, [theme]);

    return (
        <UserDetailContext.Provider value={userValue}>
            <MeContext.Provider value={{ me, loading: meLoading, refresh }}>
                <ThemeContext.Provider value={{ theme, setTheme }}>
                    <ScreenSizeContext.Provider value={{ ScreenSize, setScreenSize }}>
                        <DragDropLayoutContext.Provider value={{ DragElementLayout, setDragElementLayout }}>
                            <EmailTemplateContext.Provider value={{ emailTemplate, setEmailTemplate }}>
                                <SelectedElementContext.Provider value={{ SelectedElement, setSelectedElement }}>
                                    <HtmlCodeContext.Provider value={{ htmlCode, setHtmlCode }}>
                                        {children}
                                    </HtmlCodeContext.Provider>
                                </SelectedElementContext.Provider>
                            </EmailTemplateContext.Provider>
                        </DragDropLayoutContext.Provider>
                    </ScreenSizeContext.Provider>
                </ThemeContext.Provider>
            </MeContext.Provider>
        </UserDetailContext.Provider>
    );
}

function Provider({ children }) {
    return (
        <SessionProvider refetchOnWindowFocus={false}>
            <AppState>{children}</AppState>
        </SessionProvider>
    );
}

export default Provider;

export const useUserDetail = () => useContext(UserDetailContext);
export const useMe = () => useContext(MeContext);
export const useScreenSize = () => useContext(ScreenSizeContext);
export const useDragDropLayout = () => useContext(DragDropLayoutContext);
export const useEmailTemplate = () => useContext(EmailTemplateContext);
export const useSelectedElement = () => useContext(SelectedElementContext);
export const useHtmlCode = () => useContext(HtmlCodeContext);
export const useTheme = () => useContext(ThemeContext);
