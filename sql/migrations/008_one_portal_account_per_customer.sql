-- =============================================================================
-- 008 — Mỗi khách hàng tối đa 1 tài khoản cổng khách (1 email đăng nhập).
-- Mục "Cổng khách hàng" gộp vào mục "Khách hàng".
-- =============================================================================
BEGIN;
DROP INDEX IF EXISTS ix_customer_accounts_customer;           -- thay bằng ràng buộc duy nhất (cũng là index)
ALTER TABLE customer_accounts
  ADD CONSTRAINT uq_customer_accounts_customer UNIQUE (customer_code);
COMMENT ON TABLE customer_accounts IS 'Tài khoản cổng khách hàng — mỗi mã khách tối đa 1 tài khoản (email = tên đăng nhập).';
COMMIT;
