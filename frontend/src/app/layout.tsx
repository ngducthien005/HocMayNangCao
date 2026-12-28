import type { Metadata } from "next";
import "./globals.css";
import { AiChatProvider } from "@/components/AiChatContext";
import PortalShell from "@/components/PortalShell";

export const metadata: Metadata = {
  title: "Cổng Thông tin Sinh viên & Trợ lý AI",
  description:
    "Hệ thống quản lý sinh viên tích hợp Trợ lý AI RAG & Gợi ý lộ trình học tập",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body>
        <AiChatProvider>
          <PortalShell>{children}</PortalShell>
        </AiChatProvider>
      </body>
    </html>
  );
}
