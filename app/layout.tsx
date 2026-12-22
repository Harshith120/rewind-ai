import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rewind — A life, remembered",
  description:
    "A private home for your memories. Save the moments that matter and find them again.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
