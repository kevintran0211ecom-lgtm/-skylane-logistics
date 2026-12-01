# SkyLane Logistics — Web App

Next.js (App Router, TypeScript) · Tailwind CSS v4 · shadcn/ui · PostgreSQL (Supabase) · Drizzle ORM

**Đang chạy thử:** https://skylane-logistics.vercel.app (nội bộ `/login`, cổng khách hàng `/portal/dang-nhap`) — Vercel tự deploy từ nhánh `main`.
**Tiến độ:** [`docs/TIEN-DO.md`](docs/TIEN-DO.md) · **Báo cáo đối chiếu bản thật / bản chạy thử:** [`docs/BAO-CAO-DOI-CHIEU.md`](docs/BAO-CAO-DOI-CHIEU.md)

## Cài đặt

```bash
npm install
cp .env.example .env          # điền DATABASE_URL / DIRECT_URL của Supabase

# 1. Tạo cấu trúc DB (chạy 1 lần trên DB trống)
DATABASE_URL="$DIRECT_URL" npm run db:apply
#    hoặc dán sql/schema.sql vào Supabase → SQL Editor → Run

# 2. Sinh Drizzle types từ DB → drizzle/schema.ts, drizzle/relations.ts
npm run db:pull

# 3. Thêm component shadcn khi cần
npx shadcn@latest add button input dialog table checkbox select

npm run dev
```

## Nguyên tắc

- `sql/schema.sql` là nguồn sự thật duy nhất của cấu trúc DB; Drizzle types luôn sinh lại bằng `db:pull`, không sửa tay.
- DB chỉ giữ bất biến toàn vẹn: khóa chống trùng `order_key`, CHECK mã chuẩn hóa (TRIM+UPPER), chống chồng lấn phiên bản giá, tự khóa giá khi `xuất bảng kê`, cộng dồn tiền đã phân bổ.
- Tính DIM, làm tròn, tra bảng giá: `lib/pricing/engine.ts` (+ unit test).
- Tạo/Hủy bảng kê, ghi phiếu thu: service layer, bọc trong `db.transaction(...)`.
- NUMERIC từ Postgres về dạng `string` — không ép sang `number` khi tính tiền; dùng engine.
- Mọi lệnh ghi dữ liệu nghiệp vụ nằm trong `db.transaction(...)` → Nhật ký thao tác (trigger `audit_row`) ghi đúng người thao tác.
- Câu truy vấn con trong `` sql`…` `` ghi rõ `"bang"."cot"` cho cột bảng ngoài (Drizzle bỏ tên bảng khi select 1 bảng).

## Đăng nhập & phân quyền (Supabase Auth)

1. `.env`: điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. Supabase → Authentication → Users → **Add user** (email + mật khẩu) cho tài khoản quản trị đầu tiên.
3. Khai báo biến môi trường `BOOTSTRAP_ADMIN_EMAILS=<email đó>` (Vercel → Settings → Environment Variables), rồi đăng nhập: email trong danh sách tự được cấp **Admin**, **chỉ khi hệ thống chưa có Admin nào**. Email khác đăng nhập sẽ bị báo "chưa được cấp quyền". Có Admin rồi thì biến này không còn tác dụng.
   - Bắt buộc: Supabase → Authentication → Sign In / Providers → **tắt "Allow new users to sign up"** (chỉ SkyLane tạo tài khoản).
4. Admin tạo các tài khoản khác tại `/nguoi-dung` (Kế toán / Kho / Sale / CSKH) và gán Sale cho khách hàng ở `/khach-hang`.

Ma trận quyền nằm duy nhất ở `lib/auth/permissions.ts` (có test) và được kiểm tra ở cả trang, server action và API:

| Vai trò | Quyền |
|---|---|
| Admin | Toàn quyền, gồm mở khóa/sửa đơn đã khóa giá, người dùng, danh mục, bảng giá |
| Kế toán | Bảng kê, đối soát thu tiền, công nợ, tạo/import/sửa đơn, sửa & mở khóa đơn đã khóa giá; xem danh mục & bảng giá |
| Kho | Xem đơn, sửa kiện/kích thước/cân, trạng thái, tuyến chỉ định, tracking — **không nhận dữ liệu tiền từ server**; không sửa đơn đã khóa giá |
| Sale | Chỉ xem đơn, Tổng quan, báo giá, bảng kê & công nợ của khách có `sale_user_id` = mình |
| CSKH | Nhận/xác nhận đơn dự báo, theo dõi vận đơn (trạng thái, tracking, người nhận, hải quan, ghi chú), tra giá bán, xem bảng kê/phiếu thu, quản lý tài khoản cổng & xem như khách — **không thấy giá gốc / lợi nhuận** |

## Chức năng hiện có

| Trang | Đường dẫn | Ghi chú |
|---|---|---|
| Khách hàng | `/khach-hang` | Sale phụ trách, nhóm giá mặc định (gõ mã mới sẽ tự tạo nhóm), % điều chỉnh, nguồn đồng bộ Google Sheet |
| Tuyến vận chuyển | `/tuyen` | Dịch vụ EPK/CPN/CT, `weight_calc_mode` ACTUAL_ONLY / MAX_ACTUAL_VOL, hệ số DIM, NCC |
| Kho bảng giá | `/bang-gia` | Danh sách phiên bản, lọc theo tuyến/loại/trạng thái; chi tiết `/bang-gia/[id]` có lưới Ma trận, bảng Theo kg, lịch sử phiên bản |
| Tổng quan | `/dashboard` | Doanh thu, giá vốn, lợi nhuận theo ngày/tháng (biểu đồ + bảng), tổng công nợ phải thu (đã/chưa lên bảng kê), lọc theo KH & Sale |
| Người dùng | `/nguoi-dung` | Admin tạo tài khoản Supabase Auth, gán vai trò, khóa/mở |
| Vận đơn | `/don-hang` | Phân trang server, tìm theo mã vận đơn/tracking/KH, tab 5 trạng thái, tạo đơn nhiều kiện, import Excel/CSV/Google Sheet (chặn trùng order_key), Sửa đổi hàng loạt |
| Bảng kê | `/bang-ke` | Lọc đơn chưa lên bảng kê theo KH + ngày gửi → tạo bảng kê `SKLddMMyyXXXX` (snapshot, chuyển “xuất bảng kê”, khóa giá — 1 transaction); xuất `.xlsx` mẫu SkyLane (`/api/bang-ke/[id]/xlsx`, logo + QR ngân hàng MSB mặc định); hủy bảng kê |
| Đối soát thu tiền | `/doi-soat` | 2 cột: phiếu thu `SKLTHUddMMyyXXX` (format nghìn, đọc bằng chữ, dán ảnh Ctrl+V → Supabase Storage) / công nợ + gợi ý khớp tiền (chính xác → gộp → FIFO); lưu 1 transaction, dư → Thu thừa |
| Tra cứu giá gốc | `/bao-gia` | So sánh mọi tuyến theo điểm đến, cân, kích thước/CBM, ngày áp giá |
| Tra cứu giá bán | `/gia-ban` | Giá bán theo khách (giá riêng / nhóm / chung + % điều chỉnh) |
| Đơn hàng dự báo | `/don-du-bao` | Vùng chờ xác nhận: nhập tay, Excel mẫu SKL116, Google Sheet, đơn từ cổng KH → xác nhận thành vận đơn |
| Tạo bảng kê | `/bang-ke/tao` | Lọc theo khách + ngày gửi hoặc dán nhiều mã vận đơn/tracking; mỗi khách 1 bảng kê |
| Nhật ký thao tác | `/nhat-ky` | Admin: mọi Thêm/Sửa/Xóa (cũ → mới), đăng nhập/đăng xuất; lọc, xuất Excel |
| Cổng khách hàng | `/portal` | Tổng quan, đặt đơn, nhập Excel, vận đơn (lọc, sắp xếp, sao chép, tải Excel), tra giá, công nợ & bảng kê |

**Giao diện chung (01/12):** màu SkyLane + phông Be Vietnam Pro + chế độ tối theo máy; thanh tab các mục đang mở; tab trạng thái có màu; bảng dữ liệu chọn 50/100/300/500 dòng mỗi trang; hộp sao chép theo cột (chuột phải); Hủy / Khôi phục danh mục có kiểm tra mục chặn.
| Import Excel | `/bang-gia/import` | 2 bước: Xem trước → Xác nhận. Bắt buộc Ngày hiệu lực; file mẫu tải ở `/api/bang-gia/mau-xlsx` (sinh từ `lib/pricing/template.ts`) |

**Import bảng giá** (`lib/pricing/import-excel.ts`, thuần, có test): tự dò dòng tiêu đề "Khối lượng (KG)", tên tuyến ở dòng trên (gộp ô theo cụm), cột nước lấy mã ISO2 đầu tiêu đề. Mốc số → Ma trận; nhãn `21-44`, `45-99`, `100+`, `300+` → Theo kg dạng (Từ, Đến] nối liền. Nước có giá giống hệt được gom 1 vùng. Ghi DB trong 1 transaction: khóa phiên bản đang áp dụng, chốt `effective_to` = ngày hiệu lực mới − 1, thêm phiên bản mới (`lib/pricing/versioning.ts`). Không sửa/xóa giá cũ.

**Tự động tính lại giá** (`lib/orders/reprice.ts`): mọi thao tác tạo/import/sửa đơn gọi `repriceOrders` trong cùng transaction. Đơn `price_locked` được bỏ qua; trường trong `manual_overrides` giữ nguyên; thiếu bảng giá → vẫn cập nhật cân, giữ tiền cũ và báo lỗi.

Migration bổ sung: `sql/migrations/002` … `014` (đã gộp vào `sql/schema.sql`) — danh sách & nội dung từng file ở [`docs/TIEN-DO.md`](docs/TIEN-DO.md#cơ-sở-dữ-liệu--migration).

File mẫu sinh từ `lib/pricing/template.ts` (dùng chung web thật và bản chạy thử, có unit test đọc lại được).

## Cấu trúc bảng

| Nhóm | Bảng |
|---|---|
| Danh mục | `app_users`, `price_groups`, `customers`, `suppliers`, `routes` |
| Kho bảng giá | `pricing_versions` → `pricing_zones` → `pricing_zone_countries`, `pricing_matrix_tiers` (≤20kg), `pricing_per_kg_tiers` (>20kg) |
| Vận đơn | `orders`, `order_packages` |
| Công nợ | `statements`, `statement_items`, `receipts`, `receipt_allocations` |
| Nhật ký | `audit_logs` |

## Tự động lưu lên GitHub

- `scripts/git-autosave.sh` — commit mọi thay đổi (bỏ qua `.env`) rồi push lên `origin`.
- Khi làm việc với Claude Code, hook trong `.claude/settings.json` tự commit sau mỗi lần sửa file và push khi kết thúc lượt.
- Trên máy của bạn: `scripts/git-autosave.sh --watch` theo dõi liên tục, tự lưu 20 giây sau lần sửa cuối.
