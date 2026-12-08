import type { Metadata } from "next";
import "./globals.css";
import PortalShell from "@/components/PortalShell";

export const metadata: Metadata = {
  title: "Cổng Thông tin Sinh viên & Trợ lý AI",
  description: "Hệ thống quản lý sinh viên Modular Monolith tích hợp Trợ lý AI RAG & Gợi ý lộ trình",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <PortalShell>{children}</PortalShell>
      </body>
    </html>
  );
}
