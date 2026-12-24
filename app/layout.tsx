import type { Metadata } from "next";
import { Google_Sans_Flex } from "next/font/google";
import { orgName } from "@/lib/org";
import PlainCopy from "@/components/plain-copy";
import "react-datepicker/dist/react-datepicker.css";
import "./globals.css";

const googleSans = Google_Sans_Flex({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-google-sans",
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
      className={`${googleSans.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <PlainCopy />
        {children}
      </body>
    </html>
  );
}
