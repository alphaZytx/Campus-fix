import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "CampusFix | NIT Patna", description: "A clear path from campus complaint to resolution.", icons: { icon: "/icon.svg", apple: "/icon-192.png" } };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
