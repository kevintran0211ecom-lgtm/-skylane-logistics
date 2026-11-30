-- Vai trò CSKH (Chăm sóc khách hàng) — đã khai báo trong lib/auth/permissions.ts từ 30/11.
-- Thêm giá trị enum là thao tác không phá dữ liệu; chạy lại nhiều lần vẫn an toàn.
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'CSKH';
