import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // exceljs & postgres chỉ chạy phía server
  serverExternalPackages: ["exceljs", "postgres", "qrcode"],
  experimental: {
    // file Excel bảng giá gửi qua server action (mặc định chỉ 1 MB)
    serverActions: { bodySizeLimit: "12mb" },
  },
  // Áp cho mọi đường dẫn: chặn trang khác nhúng web vào khung (clickjacking) & không cho công cụ tìm kiếm lập chỉ mục
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
