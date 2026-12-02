-- =============================================================================
-- 015 — GIÁ VỐN & LỢI NHUẬN KINH DOANH (xem lib/pricing/capital.ts)
--  * capital_markups : % nâng theo tuyến giá gốc, có khoảng hiệu lực (không chồng nhau — app đảm bảo).
--  * orders.capital_amount = giá gốc × (1 + %) làm tròn LÊN 1.000đ; % lấy theo tuyến giá gốc
--    (tuyến chỉ định, trống → tuyến vận chuyển) có hiệu lực tại pricing_date.
--  * Trigger tự tính khi đơn CHƯA khóa giá và giá vốn KHÔNG sửa tay; đơn đã khóa giữ nguyên.
--  * business_profit = giá bán + phụ phí − giá vốn (cùng cách tính với profit = LN công ty).
-- =============================================================================

CREATE TABLE IF NOT EXISTS capital_markups (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  route_code      TEXT NOT NULL REFERENCES routes (route_code) ON UPDATE CASCADE ON DELETE CASCADE,
  pct             NUMERIC(7, 2) NOT NULL CHECK (pct > -100 AND pct <= 1000),
  effective_from  DATE NOT NULL,
  effective_to    DATE CHECK (effective_to IS NULL OR effective_to >= effective_from),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_capital_markups_route ON capital_markups (route_code, effective_from DESC);
ALTER TABLE capital_markups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON capital_markups FROM anon, authenticated;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS capital_amount     NUMERIC(18, 2),
  ADD COLUMN IF NOT EXISTS capital_overridden BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS business_profit NUMERIC(18, 2)
    GENERATED ALWAYS AS (sell_amount + surcharge_amount - capital_amount) STORED;

-- % nâng có hiệu lực tại ngày (không có → 0)
CREATE OR REPLACE FUNCTION capital_markup_pct(p_route text, p_date date) RETURNS numeric
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce((
    SELECT pct FROM capital_markups
    WHERE route_code = p_route AND effective_from <= p_date AND (effective_to IS NULL OR effective_to >= p_date)
    ORDER BY effective_from DESC LIMIT 1), 0)
$$;

-- Giá vốn = ceil(round(giá gốc × (1 + %), 2) / 1000) × 1000
CREATE OR REPLACE FUNCTION capital_from_cost(p_cost numeric, p_pct numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p_cost IS NULL THEN NULL
              ELSE ceil(round(p_cost * (1 + coalesce(p_pct, 0) / 100), 2) / 1000) * 1000 END
$$;

CREATE OR REPLACE FUNCTION orders_set_capital() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.price_locked OR NEW.capital_overridden THEN
    RETURN NEW; -- đã chốt / sửa tay: giữ nguyên
  END IF;
  NEW.capital_amount := capital_from_cost(
    NEW.cost_amount,
    capital_markup_pct(coalesce(nullif(btrim(NEW.assigned_route_code), ''), NEW.route_code),
                       (timezone('Asia/Saigon', coalesce(NEW.shipped_at, NEW.created_at)))::date));
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_orders_capital ON orders;
CREATE TRIGGER trg_orders_capital BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_set_capital();

-- Tính lại giá vốn các đơn chưa khóa, không sửa tay (của các tuyến; NULL = mọi tuyến)
CREATE OR REPLACE FUNCTION recompute_capital(p_routes text[]) RETURNS integer
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE orders o SET capital_amount = capital_from_cost(
      o.cost_amount,
      capital_markup_pct(coalesce(nullif(btrim(o.assigned_route_code), ''), o.route_code), o.pricing_date))
  WHERE NOT o.price_locked AND NOT o.capital_overridden
    AND (p_routes IS NULL OR coalesce(nullif(btrim(o.assigned_route_code), ''), o.route_code) = ANY (p_routes))
    AND o.capital_amount IS DISTINCT FROM capital_from_cost(
      o.cost_amount,
      capital_markup_pct(coalesce(nullif(btrim(o.assigned_route_code), ''), o.route_code), o.pricing_date));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION recompute_capital(text[]) FROM PUBLIC, anon, authenticated;

-- Nhật ký: bỏ cột sinh tự động business_profit
DO $$
DECLARE d text := pg_get_functiondef('audit_row()'::regprocedure);
BEGIN
  IF position('''business_profit''' IN d) = 0 THEN
    EXECUTE replace(d, '''order_key'', ''total_amount'', ''profit'',', '''order_key'', ''total_amount'', ''profit'', ''business_profit'',');
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_audit ON capital_markups;
CREATE TRIGGER trg_audit AFTER INSERT OR UPDATE OR DELETE ON capital_markups
  FOR EACH ROW EXECUTE FUNCTION audit_row('id', 'route_code');

-- Giá vốn ban đầu cho mọi đơn chưa khóa (đơn đã khóa: tính 1 lần theo % hiện có = 0 → bằng giá gốc làm tròn)
UPDATE orders SET capital_amount = capital_from_cost(cost_amount, 0) WHERE price_locked;
SELECT recompute_capital(NULL);
