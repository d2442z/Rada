import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "vazirmatn/misc/Farsi-Digits/Vazirmatn-FD-font-face.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "آزمون‌یار | آمادگی آزمون کارشناسی ارشد",
    template: "%s | آزمون‌یار",
  },
  description:
    "بانک سؤالات، ساخت آزمون اختصاصی، آزمون آنلاین و تحلیل عملکرد برای داوطلبان آزمون کارشناسی ارشد ایران.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1f3a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
