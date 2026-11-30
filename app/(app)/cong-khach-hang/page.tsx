import { redirect } from "next/navigation";

/** Mục "Cổng khách hàng" đã gộp vào "Khách hàng" — giữ đường dẫn cũ để không gãy link đã lưu */
export default function PortalAdminRedirect() {
  redirect("/khach-hang");
}
