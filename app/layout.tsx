import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import { CartProvider } from "./context/CartContext";

const plexThai = IBM_Plex_Sans_Thai({
  variable: "--font-plex-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FOUFIVVEL",
  description: "เสื้อมือสองแนว Surfwear และ Skate คัดทีละตัว ทุกตัวมีชิ้นเดียว",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className={`${plexThai.variable} ${geistMono.variable} antialiased bg-canvas text-ink`}>
        {/* CartProvider ต้องครอบทั้ง Navbar และ main เพื่อให้ทุกส่วนเข้าถึงข้อมูลตะกร้าได้ */}
        <CartProvider>
          <Navbar />
          <main className="min-h-screen">{children}</main>
        </CartProvider>
      </body>
    </html>
  );
}
