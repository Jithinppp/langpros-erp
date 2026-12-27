import type { Metadata } from "next";
import { Sora } from "next/font/google";
import { orgName } from "@/lib/org";
import PlainCopy from "@/components/plain-copy";
import "react-datepicker/dist/react-datepicker.css";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-sora",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: `${orgName} ERP`,
  description: "Inventory and project management for AV companies",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sora.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <PlainCopy />
        {children}
      </body>
    </html>
  );
}
