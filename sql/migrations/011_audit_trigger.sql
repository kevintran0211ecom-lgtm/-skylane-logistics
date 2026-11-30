-- =============================================================================
-- 011 — NHẬT KÝ THAO TÁC tự động bằng trigger
--  * Mọi Thêm / Sửa / Xóa trên các bảng quan trọng được ghi vào audit_logs,
--    kèm giá trị cũ → mới của từng cột thay đổi (cột kỹ thuật bị bỏ qua).
--  * Người thao tác: ứng dụng đặt app.actor_id / app.actor_name / app.actor_role
--    bằng set_config(..., true) ở đầu mỗi transaction (lib/db/index.ts).
--    Không có → "Hệ thống" (vd. script, đồng bộ nền).
--  * Đăng nhập / đăng xuất: ứng dụng ghi thẳng (lib/audit/log.ts).
--  * audit_logs.action = Lệnh: 'Thêm' | 'Sửa' | 'Xóa' | 'Đăng nhập' | 'Đăng xuất'.
-- =============================================================================

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS entity_key  TEXT,   -- mã định danh dễ đọc: mã vận đơn, mã KH, số bảng kê…
  ADD COLUMN IF NOT EXISTS actor_name  TEXT,   -- tên / email người thao tác tại thời điểm ghi
  ADD COLUMN IF NOT EXISTS actor_role  TEXT;   -- vai trò tại thời điểm ghi ("Kế toán", "Khách hàng"…)

CREATE INDEX IF NOT EXISTS ix_audit_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_audit_key     ON audit_logs (upper(entity_key), created_at DESC);

CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- Cột kỹ thuật / sinh tự động: không ghi
  ignored  CONSTANT text[] := ARRAY[
    'created_at', 'updated_at', 'row_version', 'created_by', 'updated_by', 'last_login_at', 'last_synced_at',
    'order_key', 'total_amount', 'profit', 'pricing_date', 'overpaid_amount', 'balance_amount',
    'price_locked_at', 'price_locked_by', 'sell_version_id', 'cost_version_id', 'manual_overrides',
    'decided_by', 'created_by_account', 'cancelled_by', 'file_path'];
  -- Cột JSON lớn: chỉ ghi "đã thay đổi"
  bulky    CONSTANT text[] := ARRAY['data', 'customs_items', 'sync_config', 'proof_images'];
  id_col   text := TG_ARGV[0];
  key_col  text := coalesce(TG_ARGV[1], TG_ARGV[0]);
  o        jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  n        jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  r        jsonb := coalesce(n, o);
  diff     jsonb := '{}'::jsonb;
  k        text;
  v_actor  uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    FOR k IN SELECT jsonb_object_keys(n) LOOP
      CONTINUE WHEN k = ANY (ignored) OR (o -> k) IS NOT DISTINCT FROM (n -> k);
      diff := diff || jsonb_build_object(k, CASE WHEN k = ANY (bulky) THEN '["…","đã thay đổi"]'::jsonb ELSE jsonb_build_array(o -> k, n -> k) END);
    END LOOP;
    IF diff = '{}'::jsonb THEN RETURN NULL; END IF;  -- chỉ đổi cột kỹ thuật → không ghi
  ELSIF TG_OP = 'DELETE' THEN
    -- Lưu ảnh chụp dòng bị xóa (bỏ cột trống / kỹ thuật / JSON lớn)
    SELECT coalesce(jsonb_object_agg(e.key, jsonb_build_array(e.value, NULL)), '{}'::jsonb) INTO diff
    FROM jsonb_each(o) e
    WHERE NOT (e.key = ANY (ignored) OR e.key = ANY (bulky)) AND e.value <> 'null'::jsonb AND e.value <> '""'::jsonb;
  END IF;

  v_actor := nullif(current_setting('app.actor_id', true), '')::uuid;
  IF v_actor IS NOT NULL AND NOT EXISTS (SELECT 1 FROM app_users WHERE id = v_actor) THEN v_actor := NULL; END IF;

  INSERT INTO audit_logs (entity_type, entity_id, entity_key, action, changes, actor_id, actor_name, actor_role)
  VALUES (
    TG_TABLE_NAME,
    coalesce(r ->> id_col, ''),
    r ->> key_col,
    CASE TG_OP WHEN 'INSERT' THEN 'Thêm' WHEN 'UPDATE' THEN 'Sửa' ELSE 'Xóa' END,
    diff,
    v_actor,
    coalesce(nullif(current_setting('app.actor_name', true), ''), 'Hệ thống'),
    nullif(current_setting('app.actor_role', true), '')
  );
  RETURN NULL;
END $$;

-- Gắn trigger: (cột id, cột mã định danh)
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('orders',            'id',            'bill_code'),
    ('order_drafts',      'id',            'bill_code'),
    ('customers',         'customer_code', 'customer_code'),
    ('routes',            'route_code',    'route_code'),
    ('suppliers',         'supplier_code', 'supplier_code'),
    ('price_groups',      'code',          'code'),
    ('pricing_versions',  'id',            'name'),
    ('statements',        'id',            'statement_no'),
    ('receipts',          'id',            'receipt_no'),
    ('receive_accounts',  'id',            'name'),
    ('app_users',         'id',            'email'),
    ('customer_accounts', 'id',            'email')
  ) AS v(tbl, id_col, key_col)
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit ON %I', t.tbl);
    EXECUTE format('CREATE TRIGGER trg_audit AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_row(%L, %L)', t.tbl, t.id_col, t.key_col);
  END LOOP;
END $$;

-- Hàm trigger không được gọi trực tiếp qua API
REVOKE ALL ON FUNCTION audit_row() FROM PUBLIC, anon, authenticated;
