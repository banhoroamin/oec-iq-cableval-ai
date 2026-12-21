import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OEC-IQ | CableVal AI — Maritime Cable Valuation & Fleet Optimization",
  description:
    "Executive financial valuation, DaaS pricing, and maritime fleet optimization platform for Oceanic Environmental Cables GmbH (OEC).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans min-h-screen bg-[#F8FAFC] text-[#0B2545]">
        {children}
      </body>
    </html>
  );
}
