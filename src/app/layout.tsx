import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import { Toaster } from "sonner";
import { LiquidBackdrop } from "@/components/glass/LiquidBackdrop";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LabSync — Diagnostic Clinic Operations",
  description:
    "Multi-tenant SaaS operations workspace for independent blood testing and diagnostic clinics in India.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const hasClerkPublishableKey = Boolean(publishableKey?.trim());

  const content = (
    <>
      <LiquidBackdrop />
      {children}
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          className:
            "rounded-2xl border border-white/80 bg-white/90 backdrop-blur-xl shadow-lg",
        }}
      />
    </>
  );

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {hasClerkPublishableKey ? (
          <ClerkProvider
            appearance={{
              theme: shadcn,
              variables: {
                colorPrimary: "#6B0F2D",
                colorPrimaryForeground: "#FFFFFF",
                colorForeground: "#1F1F1F",
                colorMutedForeground: "#6B7280",
                colorRing: "#D6336C",
              },
            }}
          >
            {content}
          </ClerkProvider>
        ) : (
          content
        )}
      </body>
    </html>
  );
}
