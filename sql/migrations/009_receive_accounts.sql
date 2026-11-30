-- Danh mục Tài khoản nhận tiền (MSB, Tiền mặt, TK ngân hàng khác…) — chọn khi lập phiếu thu.
-- receipts.received_account vẫn lưu tên dạng text (giữ nguyên lịch sử khi đổi/ẩn tài khoản).
CREATE TABLE IF NOT EXISTS receive_accounts (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL CHECK (btrim(name) <> ''),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 100,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_receive_accounts_name ON receive_accounts (lower(btrim(name)));

INSERT INTO receive_accounts (name, sort_order) VALUES
  ('MSB - 3812042003 (HOANG THU THAO)', 0),
  ('Tiền mặt', 10)
ON CONFLICT DO NOTHING;
-- Tài khoản đã từng dùng trong phiếu thu cũ
INSERT INTO receive_accounts (name)
SELECT DISTINCT btrim(received_account) FROM receipts WHERE btrim(received_account) <> ''
ON CONFLICT DO NOTHING;

ALTER TABLE receive_accounts ENABLE ROW LEVEL SECURITY;
