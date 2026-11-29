import { Header } from "@/components/custom/Header";

export default function JobsLayout({ children }) {
    return (
        <div>
            <Header />
            {children}
        </div>
    );
}
