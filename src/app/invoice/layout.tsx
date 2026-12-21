import type { Metadata } from "next";
import localFont from "next/font/local";

/* Private area: kept out of search engines, never cached, not linked from the public site. */
export const metadata: Metadata = {
  title: "Invoices",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const dynamic = "force-dynamic";

const montserrat = localFont({
  variable: "--font-inv",
  display: "swap",
  src: [
    { path: "../../invoice-assets/fonts/Montserrat-400.ttf", weight: "400" },
    { path: "../../invoice-assets/fonts/Montserrat-500.ttf", weight: "500" },
    { path: "../../invoice-assets/fonts/Montserrat-600.ttf", weight: "600" },
    { path: "../../invoice-assets/fonts/Montserrat-700.ttf", weight: "700" },
  ],
});
const oswald = localFont({
  variable: "--font-inv-head",
  display: "swap",
  src: [{ path: "../../invoice-assets/fonts/Oswald-700.ttf", weight: "700" }],
});

export default function InvoiceLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${montserrat.variable} ${oswald.variable} min-h-screen bg-[#f4f6f4] text-ink`}>{children}</div>;
}
