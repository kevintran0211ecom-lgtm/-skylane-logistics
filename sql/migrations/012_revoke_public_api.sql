-- =============================================================================
-- 012 — Đóng hẳn API công khai của Supabase (PostgREST) trên schema public
--  App chỉ đọc/ghi dữ liệu qua server bằng DATABASE_URL (vai trò postgres);
--  không chỗ nào dùng supabase-js để đọc bảng. Khóa anon (lộ trên trình duyệt)
--  và người đăng nhập (authenticated) vì vậy không cần quyền gì trên public.
--  Đây là lớp bảo vệ thứ 2, bên cạnh RLS (đã bật, không có policy): nếu sau này
--  có ai lỡ tắt RLS một bảng, dữ liệu vẫn không bị lộ qua API công khai.
--  service_role và postgres giữ nguyên quyền.
--  Hoàn tác (nếu sau này cần dùng supabase-js đọc bảng): GRANT lại có chọn lọc + viết policy RLS.
-- =============================================================================

REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, PUBLIC;

-- Bảng / sequence / hàm tạo mới về sau cũng không tự cấp quyền cho anon, authenticated
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated, PUBLIC;
