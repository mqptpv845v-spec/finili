import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Finali | Clear media plans & calm campaign production",
    template: "%s | Finali",
  },
  description:
    "Simple tools that help agencies go from messy Excel media plans to print-ready files without the stress. Launching Finali Plan in Q1 2027 and Finali Check in Q2 2027.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="min-h-screen bg-[#F5F5F5] text-[#191A1C] antialiased selection:bg-[#FFFE7D] selection:text-[#191A1C]"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {children}
      </body>
    </html>
  );
}
