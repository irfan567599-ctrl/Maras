import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NORAH Western Collection - 3D Reel Studio",
  description: "3D Luxury Boutique Reel & Story Studio",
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
