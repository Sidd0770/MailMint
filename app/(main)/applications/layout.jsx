import { Header } from "@/components/custom/Header";

export default function ApplicationsLayout({ children }) {
    return (
        <div>
            <Header />
            {children}
        </div>
    );
}
