-- =============================================================================
-- 013 — Hủy / Khôi phục danh mục có kiểm tra (giống bản chạy thử)
--  Khách hàng, Tuyến vận chuyển, Nhóm giá, Bảng giá: "Hủy" = ngừng dùng (is_active = false /
--  bảng giá status ARCHIVED), KHÔNG xóa dữ liệu; lưu thời điểm, người hủy, lý do. Khôi phục xóa các cột này.
--  Thêm cột là thao tác không phá dữ liệu; chạy lại an toàn.
-- =============================================================================
ALTER TABLE customers        ADD COLUMN IF NOT EXISTS inactive_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS inactive_by UUID REFERENCES app_users(id) ON DELETE SET NULL, ADD COLUMN IF NOT EXISTS inactive_reason TEXT;
ALTER TABLE routes           ADD COLUMN IF NOT EXISTS inactive_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS inactive_by UUID REFERENCES app_users(id) ON DELETE SET NULL, ADD COLUMN IF NOT EXISTS inactive_reason TEXT;
ALTER TABLE price_groups     ADD COLUMN IF NOT EXISTS inactive_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS inactive_by UUID REFERENCES app_users(id) ON DELETE SET NULL, ADD COLUMN IF NOT EXISTS inactive_reason TEXT;
ALTER TABLE pricing_versions ADD COLUMN IF NOT EXISTS inactive_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS inactive_by UUID REFERENCES app_users(id) ON DELETE SET NULL, ADD COLUMN IF NOT EXISTS inactive_reason TEXT;
