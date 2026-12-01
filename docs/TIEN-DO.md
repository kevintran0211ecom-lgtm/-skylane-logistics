# SkyLane — Tiến độ dự án

Cập nhật: **01/12/2026 23:25** (giờ Việt Nam) · Commit code mới nhất trước tài liệu này: `78cb32c`

## Trạng thái hiện tại

- **Bản thật đang chạy thử:** https://skylane-logistics.vercel.app — nội bộ `/login`, cổng khách hàng `/portal/dang-nhap`.
- **Hạ tầng:**
  - Vercel: dự án `skylane-logistics`, gói Hobby, Node 22.x, vùng sin1 (Singapore), tự deploy từ nhánh `main`.
  - Supabase: dự án `skylane-logistics`, vùng ap-southeast-1, migration 002–014 đã áp dụng.
- **Kiểm thử:** 186/186 unit test, `tsc` sạch; bản production `78cb32c` trên Vercel ở trạng thái READY.
- **Bản chạy thử (demo, chỉ chạy trong trình duyệt):** nguồn ở `demo/`. Tại đợt đối chiếu rạng sáng 01/12, bản thật đã có đủ chức năng của bản chạy thử, trừ 4 mục "Để sau" bên dưới.

## Nhật ký tiến độ

| Ngày | Commit | Nội dung |
| --- | --- | --- |
| 01/12 18:30 | `027c9c3`, `78cb32c` | Vận đơn: cột Sale, ô lọc Sale, cột Sale trong file Excel; `78cb32c` sửa lỗi build Vercel và cho sắp xếp theo Sale |
| 01/12 17:59 | `25aafcf` | Tách phiên đăng nhập nội bộ và cổng khách hàng (cổng dùng cookie `sb-skl-portal-auth`; khách đang đăng nhập phải đăng nhập lại một lần) |
| 01/12 16:36 | `9227bfd` | Tên tuyến khách thấy: áp đồng bộ ở nội bộ và cổng KH; bỏ mã thật dưới cột tuyến ở Vận đơn |
| 01/12 15:49 | `6a10e1e` | Vận đơn: tách cột Tuyến vận chuyển và Tuyến chỉ định |
| 01/12 15:30 | `51ebf17` | Bảng kê: bỏ dòng Nội dung chuyển khoản khỏi mẫu |
| 01/12 15:27 | `8e701e5` | Tên tuyến hiển thị cho khách, khách không thấy mã tuyến thật (migration 014) |
| 01/12 14:33 | `a1e14a4` | Bảo mật: chặn nhúng web vào khung và chặn công cụ tìm kiếm lập chỉ mục |
| 01/12 14:20 | `572c126` | Ảnh nền trang đăng nhập nội bộ và cổng khách hàng |
| 01/12 13:51 | `ee43c4c`, `4f913d2`, `a38fe26` | Kho bảng giá: lọc thời gian hiệu lực, sửa giá trong phiên bản (không ảnh hưởng đơn đã khóa); hai commit sau sửa lỗi build |
| 01/12 13:32 | `cc0a0f0`, `15476ff` | Bảng kê: tích chọn và tải hàng loạt `.zip`; `15476ff` sửa lỗi build |
| 01/12 01:50 | `48f9402` | **Đợt 4** — Hủy / Khôi phục có kiểm tra cho Khách hàng, Tuyến, Nhóm giá, Bảng giá (migration 013); bỏ ô "Đang hoạt động" trong form sửa |
| 01/12 01:40 | `d9505e1` | **Đợt 3** — Bảng kê lọc khoảng ngày & công nợ, dòng tổng; xem trước bảng kê đúng mẫu in (logo, QR MSB); Tạo bảng kê tra nhiều mã |
| 01/12 01:30 | `144a288` | **Đợt 2** — Vận đơn lọc gợi ý Khách hàng / Tuyến chỉ định / Điểm đến, 50/100/300/500 dòng mỗi trang, cột Người nhận & Tên hàng; Cổng KH lọc Tuyến / Điểm đến, báo mã không thấy, sắp xếp |
| 01/12 01:20 | `d35ae24` | **Đợt 1** — Giao diện như bản chạy thử (màu SkyLane, phông Be Vietnam Pro, chế độ tối), thanh tab, menu Tạo bảng kê, tab trạng thái có màu |
| 01/12 01:10 | `14e3904` | Sửa lỗi câu truy vấn con: Đối soát lỗi trang; công nợ theo khách bị cộng dồn mọi khách |
| 01/12 00:38 | — | **Đưa lên Vercel**, chủ dự án đăng nhập Admin thành công |
| 30/11 23:10 | `a90251c` | Bảo mật: migration 012 đóng API công khai; Admin đầu tiên chỉ cấp qua `BOOTSTRAP_ADMIN_EMAILS` |
| 30/11 23:00 | `6751bd6` | Vai trò CSKH (010); Nhật ký thao tác tự động bằng trigger (011); hộp sao chép thống nhất |
| 30/11 | `a0c1205` … `3aaae07` | Nút xem mật khẩu, sửa hàng loạt bằng Excel, cột Quá hạn bảng kê, Tài khoản nhận tiền (009), mỗi khách 1 tài khoản cổng (008) |
| 30/11 | `ab8cfbf`, `ccb9ca0` | Cổng KH tách cột Tracking + hộp sao chép; Tổng quan theo EPK/CPN/CT |
| 28/11 | — | Cổng khách hàng giai đoạn 1 (007); Tra cứu giá gốc / giá bán; tải Excel vận đơn tự chọn cột |
| 26–27/11 | — | Theo bản góp ý: vận đơn, bảng kê, đối soát, kho bảng giá; nhóm giá; mẫu nhập đơn cho khách; QR MSB mặc định |
| 25/11 | — | Chặng 1–8: cấu trúc DB, engine giá, import bảng giá, vận đơn, bảng kê, đối soát, phân quyền |

## Báo cáo đối chiếu bản thật / bản chạy thử (01/12)

Chi tiết từng mục, quyết định của chủ dự án và kết quả: [`docs/BAO-CAO-DOI-CHIEU.md`](./BAO-CAO-DOI-CHIEU.md).

- Đã làm: 15 mục (#1–#6, #8–#13, #16–#18).
- **Để sau** (chủ dự án chọn):
  - #7 biểu tượng ⚠ cho đơn chưa có giá;
  - #14 Tổng quan: nút "Xem bảng" và hiện tất cả khách;
  - #15 Nhật ký: cột Chức năng / Thao tác;
  - #19 Cổng KH: cột Tên hàng và dòng tổng các đơn đã chọn.

## Cơ sở dữ liệu — migration

| File | Nội dung |
| --- | --- |
| `002`–`006` | Ghi đè cân/giá, đánh số bảng kê & phiếu thu, tài khoản nhận + bucket ảnh chứng từ, nhóm giá, đơn dự báo, thời gian xuất hàng |
| `007_customer_portal` | Cổng khách hàng: tài khoản khách, đơn nguồn PORTAL |
| `008_one_portal_account_per_customer` | Mỗi khách tối đa 1 tài khoản cổng |
| `009_receive_accounts` | Danh mục tài khoản nhận tiền |
| `010_role_cskh` | Vai trò CSKH |
| `011_audit_trigger` | Nhật ký thao tác tự động (trigger `audit_row` trên 12 bảng) |
| `012_revoke_public_api` | Thu hồi quyền `anon` / `authenticated` trên schema `public` |
| `013_cancel_restore` | Cột `inactive_at` / `inactive_by` / `inactive_reason` cho Hủy / Khôi phục |
| `014_route_customer_name` | Cột `routes.customer_name` (tên tuyến hiển thị cho khách), không trùng giữa các tuyến |

## Quy tắc kỹ thuật cần nhớ

1. Mọi lệnh ghi dữ liệu nghiệp vụ nằm trong `db.transaction(...)`; khi đó Nhật ký ghi đúng người thao tác (`lib/db/index.ts`).
2. Câu truy vấn con trong `` sql`…` `` phải ghi rõ `"bang"."cot"` cho cột của bảng ngoài. Drizzle bỏ tên bảng khi select 1 bảng, nên viết thiếu sẽ gây lỗi "ambiguous" hoặc tính sai mà không báo lỗi.
3. Repo không định dạng bằng prettier; không chạy `prettier --write` lên file cũ.
4. Đẩy lên `main` = cập nhật bản chính thức đang có người dùng thử, nên phải kiểm thử trước.
5. `DATABASE_URL` trên Vercel phải là **Transaction pooler** (cổng 6543). Chuỗi Direct connection chỉ có IPv6, Vercel không kết nối được.

## Còn chờ chủ dự án

- Kiểm tra bản thật theo danh sách ở cuối báo cáo đối chiếu.
- Thử trên bản thật: đăng nhập cùng lúc nội bộ và cổng KH trên một trình duyệt, đăng xuất một bên không ảnh hưởng bên kia.
- Thử trên bản thật: tên tuyến khách thấy ở các trang; cột, ô lọc Sale và file Excel.
- Xác nhận quy trình: sửa bản thật trước, sau đó mới cập nhật bản chạy thử.
- Nhập dữ liệu thật: bảng giá (tuyến UPS HAN D chưa có giá), khách hàng, nhân viên, tài khoản cổng cho khách.
- Chốt chính sách mật khẩu cho tài khoản khách.
- Tên miền oms.skylane.vn (`PORTAL_HOST`); nâng Vercel lên gói Pro khi dùng chính thức.
- Chốt luồng chứng từ chuyển khoản cho giai đoạn 2 của cổng khách hàng.

## Việc kỹ thuật tiếp theo

- Kiểm thử cách ly dữ liệu giữa các khách trên cổng KH bản thật, khi có tài khoản khách thử.
- Thêm biến môi trường bí mật cho Preview nếu dùng nhánh thử nghiệm.
- Thêm cấu hình ESLint.
- Bản chạy thử: cột Sale mới build lại, chưa thử.
