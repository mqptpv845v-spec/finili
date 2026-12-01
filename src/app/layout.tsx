import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Finali | Clear media plans & calm campaign production",
    template: "%s | Finali",
  },
  description:
    "Finali is the bridge between media planning and creative production. Drop your Excel schedule, strip pricing in your browser, verify sizes against publisher specs, and get ready-to-build InDesign templates and one clean link, with zero sign-up friction.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="min-h-screen bg-[#F5F5F5] text-[#191A1C] antialiased selection:bg-[#FFFFA8] selection:text-[#191A1C]"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {children}
      </body>
    </html>
  );
}
