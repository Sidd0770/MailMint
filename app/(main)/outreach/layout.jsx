import React from 'react'
import {Header} from "@/components/custom/Header";

export default function OutreachLayout({children}) {
    return (
        <div>
            <Header/>
            {children}
        </div>
    )
}
