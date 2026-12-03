import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Finali | Clear media plans & calm campaign production",
    template: "%s | Finali",
  },
  description:
    "Finali turns agency media plans into a shared production overview with visual format cards, deadlines and publisher-spec references. Commercial rates are removed in the browser. No account required.",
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
