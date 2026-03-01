import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevRel Agent Platform",
  description: "AI-powered developer relations agent",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
