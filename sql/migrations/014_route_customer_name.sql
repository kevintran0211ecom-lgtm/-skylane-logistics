-- Tên tuyến hiển thị cho khách: khách (cổng khách hàng, file bảng kê) thấy tên này thay mã tuyến thật.
ALTER TABLE routes ADD COLUMN IF NOT EXISTS customer_name TEXT;
-- Không trùng giữa các tuyến (không phân biệt hoa thường; bỏ khoảng trắng thừa)
CREATE UNIQUE INDEX IF NOT EXISTS uq_routes_customer_name
  ON routes (upper(regexp_replace(btrim(customer_name), '\s+', ' ', 'g')))
  WHERE customer_name IS NOT NULL AND btrim(customer_name) <> '';
