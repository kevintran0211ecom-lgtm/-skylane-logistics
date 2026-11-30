# Báo cáo đối chiếu bản thật / bản chạy thử — 01/12/2026

Bản gốc có cột chọn quyết định nằm trong Claude Doc của chủ dự án. File này là bản lưu trong repo.

## 1. Lỗi phát hiện khi kiểm tra (đã sửa — `14e3904`)

- Trang Đối soát lỗi khi chọn khách: câu truy vấn danh sách phiếu thu viết `id` mà không ghi rõ bảng nào → `column reference "id" is ambiguous`.
- Bảng công nợ theo khách ở Đối soát **cộng dồn công nợ của tất cả khách** vào từng dòng. Hệ thống không báo lỗi gì, chỉ hiện số sai.
- Cùng kiểu lỗi ở: danh sách bảng giá, tìm bảng kê theo mã vận đơn, Tạo bảng kê, số kiện có kích thước, số khách theo Sale.

## 2. Tính năng bản thật còn thiếu và quyết định

| # | Màn hình | Bản chạy thử có, bản thật chưa có | Mức độ | Quyết định | Kết quả |
| --- | --- | --- | --- | --- | --- |
| 1 | Chung | Thanh tab các mục đang mở | Cao | Làm | Đợt 1 |
| 2 | Chung | Mục "Tạo bảng kê" trên menu | Thấp | Làm | Đợt 1 |
| 3 | Vận đơn | Tab trạng thái có màu | Trung bình | Làm | Đợt 1 |
| 4 | Vận đơn | Lọc nhanh có gợi ý: Khách hàng, Tuyến chỉ định, Điểm đến | Cao | Làm | Đợt 2 |
| 5 | Vận đơn | 50/100/300/500 dòng mỗi trang, trang đầu/cuối, ô nhập số trang | Cao | Làm | Đợt 2 |
| 6 | Vận đơn | Cột Người nhận, Tên hàng | Trung bình | Làm | Đợt 2 |
| 7 | Vận đơn | Biểu tượng ⚠ khi đơn chưa tra được giá | Trung bình | Để sau | — |
| 8 | Bảng kê | Lọc theo khoảng thời gian (Ngày tạo / Kỳ đơn hàng) | Trung bình | Làm | Đợt 3 |
| 9 | Bảng kê | Lọc Công nợ chi tiết | Trung bình | Làm | Đợt 3 |
| 10 | Bảng kê | Dòng tổng: Số bảng kê, Tổng tiền, Đã thu, Còn nợ | Trung bình | Làm | Đợt 3 |
| 11 | Chi tiết bảng kê | Xem trước đúng mẫu in (logo, lưu ý, tài khoản nhận, QR MSB) | Trung bình | Làm | Đợt 3 |
| 12 | Tạo bảng kê | Dán nhiều mã để tra và chọn nhanh, phân loại kết quả | Cao | Làm | Đợt 3 |
| 13 | Khách hàng, Tuyến, Nhóm giá, Kho bảng giá | Hủy / Khôi phục có kiểm tra mục chặn, liệt kê ảnh hưởng, lý do hủy | Cao | Làm | Đợt 4 |
| 14 | Tổng quan | Nút "Xem bảng"; bảng theo khách hiện tất cả | Thấp | Để sau | — |
| 15 | Nhật ký thao tác | Cột Chức năng, Thao tác | Thấp | Để sau | — |
| 16 | Cổng KH · Vận đơn | Tab có màu | Trung bình | Làm | Đợt 1 |
| 17 | Cổng KH · Vận đơn | Lọc gợi ý Tuyến, Điểm đến; báo mã không tìm thấy | Cao | Làm | Đợt 2 |
| 18 | Cổng KH · Vận đơn | Sắp xếp theo cột; chọn số dòng mỗi trang | Trung bình | Làm | Đợt 2 |
| 19 | Cổng KH · Vận đơn | Cột Tên hàng; dòng tổng các đơn đã chọn | Thấp | Để sau | — |

**Đã tương đương nhau từ trước:** Đơn hàng dự báo, Tra cứu giá gốc, Tra cứu giá bán, Đối soát (sau khi sửa lỗi), Khách hàng và tài khoản cổng, Nhóm giá, Tuyến, Kho bảng giá (trừ #13), các cửa sổ sửa vận đơn, và trên cổng khách: Tổng quan, Đặt đơn, Nhập Excel, Tra giá, Công nợ.

**Chỉ có ở bản thật:** trang Người dùng & quyền, Nhật ký ghi tự động mọi thay đổi, Tổng quan xem theo ngày hoặc tháng.

## 3. Màu sắc và phông chữ (đã áp dụng — Đợt 1)

| | Bản chạy thử (đã áp vào bản thật) | Bản thật trước đây |
| --- | --- | --- |
| Nền trang | Xám xanh nhạt #f4f6fb | Trắng |
| Nút chính | Xanh navy SkyLane #1f3a8a | Xanh dương sáng |
| Phông chữ | Be Vietnam Pro | Phông mặc định của máy |
| Chế độ tối | Tự theo cài đặt máy | Chưa bật |

## 4. Xác nhận của chủ dự án

- [x] Chọn quyết định cho từng mục
- [x] Đưa bản sửa lỗi Đối soát lên ngay
- [x] Vận đơn mặc định 300 dòng mỗi trang
- [x] Áp bộ màu, phông chữ của bản chạy thử, bật chế độ tối theo máy
- [x] Đồng ý thay đổi database cho Hủy / Khôi phục
- [ ] Từ nay sửa bản thật trước, sau đó mới cập nhật bản chạy thử

## 5. Kết quả cập nhật

| Đợt | Commit | Mục |
| --- | --- | --- |
| Sửa lỗi | `14e3904` | Mục 1 |
| 1 | `d35ae24` | #1, #2, #3, #16 + màu sắc |
| 2 | `144a288` | #4, #5, #6, #17, #18 |
| 3 | `d9505e1` | #8–#12 |
| 4 | `48f9402` | #13 |

Cần chủ dự án kiểm tra trên bản thật:

- [ ] Thanh tab: mở vài mục, đóng tab, tải lại trang.
- [ ] Vận đơn: lọc Khách hàng / Tuyến chỉ định / Điểm đến, đổi số dòng mỗi trang, Tải Excel theo bộ lọc.
- [ ] Đối soát: chọn khách, danh sách phiếu thu và công nợ từng khách hiện đúng.
- [ ] Bảng kê: lọc ngày và công nợ; bản xem trước có logo và QR.
- [ ] Tạo bảng kê: dán vài mã, xem báo cáo phân loại.
- [ ] Hủy thử một tuyến hoặc nhóm giá chưa dùng rồi Khôi phục.
- [ ] Cổng KH (Xem như khách): lọc Tuyến / Điểm đến, sắp xếp theo cột.
