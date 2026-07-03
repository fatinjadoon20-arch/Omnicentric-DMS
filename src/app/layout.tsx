import type { Metadata } from "next";
import GlobalInputBehaviors from "@/components/GlobalInputBehaviors";
import AppLayout from "@/components/AppLayout";
import "./globals.css";

export const metadata: Metadata = {
  title: "Omnicentric DMS",
  description: "Distribution Management System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-black font-sans">
        <GlobalInputBehaviors />
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
