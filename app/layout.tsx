import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GridPhoenix AI",
  description: "Graph-powered intelligent black start decision platform"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
