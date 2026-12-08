import { Header } from "@/components/custom/Header";

export default function SheetLayout({ children }) {
    return (
        <div>
            <Header />
            {children}
        </div>
    );
}
