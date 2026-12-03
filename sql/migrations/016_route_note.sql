-- 016 — Ghi chú tuyến: cột routes.note đã có từ schema gốc (lệnh dưới không đổi gì). Từ 03/12 ghi chú hiện khi bấm tên tuyến ở các trang tra giá.
ALTER TABLE routes ADD COLUMN IF NOT EXISTS note TEXT;
