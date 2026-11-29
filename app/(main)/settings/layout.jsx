import { Header } from "@/components/custom/Header";

export default function SettingsLayout({ children }) {
    return (
        <div>
            <Header />
            {children}
        </div>
    );
}
