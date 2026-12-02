import type { LucideIcon } from "lucide-react";
import { Calculator, FilePlus2, BadgeDollarSign, Percent, TrendingUp, BookOpenText, FileSpreadsheet, History, Inbox, LayoutDashboard, Package, Receipt, Route, Scale, ShieldCheck, Tags, Users } from "lucide-react";
import { can, ROUTE_PERMISSION, type Role } from "@/lib/auth/permissions";

/** Menu nội bộ — dùng chung cho thanh bên và thanh tab */
export const NAV: { group: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Vận hành",
    items: [
      { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
      { href: "/don-du-bao", label: "Đơn hàng dự báo", icon: Inbox },
      { href: "/don-hang", label: "Vận đơn", icon: Package },
      { href: "/bao-gia", label: "Tra cứu giá gốc", icon: Scale },
      { href: "/tra-gia-von", label: "Tra cứu giá vốn", icon: Calculator },
      { href: "/gia-ban", label: "Tra cứu giá bán", icon: BadgeDollarSign },
    ],
  },
  {
    group: "Tài chính",
    items: [
      { href: "/bang-ke", label: "Bảng kê", icon: FileSpreadsheet },
      { href: "/bang-ke/tao", label: "Tạo bảng kê", icon: FilePlus2 },
      { href: "/doi-soat", label: "Đối soát thu tiền", icon: Receipt },
      { href: "/loi-nhuan-kinh-doanh", label: "Lợi nhuận kinh doanh", icon: TrendingUp },
    ],
  },
  {
    group: "Danh mục",
    items: [
      { href: "/khach-hang", label: "Khách hàng", icon: Users },
      { href: "/nhom-gia", label: "Nhóm giá", icon: Tags },
      { href: "/tuyen", label: "Tuyến vận chuyển", icon: Route },
      { href: "/bang-gia", label: "Kho bảng giá", icon: BookOpenText },
      { href: "/gia-von", label: "Giá vốn", icon: Percent },
      { href: "/nguoi-dung", label: "Người dùng & quyền", icon: ShieldCheck },
      { href: "/nhat-ky", label: "Nhật ký thao tác", icon: History },
    ],
  },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);

/** Mục menu ứng với đường dẫn (khớp tiền tố dài nhất: /bang-ke/tao → Tạo bảng kê, /bang-ke/12 → Bảng kê) */
export function navItemFor(pathname: string) {
  return NAV_ITEMS.filter((it) => pathname === it.href || pathname.startsWith(`${it.href}/`)).sort((x, y) => y.href.length - x.href.length)[0] ?? null;
}

export const navAllowed = (role: Role, href: string) => can(role, ROUTE_PERMISSION[href]);
