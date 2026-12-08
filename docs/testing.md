# Kết quả kiểm thử website Quán nhậu 5&5

Ngày kiểm thử: 08/12/2026. Bản gốc được kiểm tra: commit `24bfb1f` trên nhánh `feature/website-ban-dau`. Sau đó có chỉnh nhãn ảnh và vị trí chữ trên bảng hiệu minh họa.

| Nội dung | Kết quả | Cách kiểm tra và ghi chú |
| --- | --- | --- |
| Thực đơn | Đạt | Đối chiếu 49 tên món với thực đơn đã xác nhận; 46 món giá mẫu 60.000đ, ba món gà 130.000đ. Gà nướng có ghi chú liên hệ trước. Giá chưa phải giá bán đã xác nhận. |
| Tìm kiếm, lọc, xem thêm | Đạt trong phạm vi kiểm tra | 291 kiểm tra logic bằng môi trường DOM mô phỏng, không có kiểm tra thất bại. Bao gồm tìm đủ 49 món bằng tên có dấu, không dấu, viết hoa; lọc nhóm, kết hợp tìm kiếm, xem thêm và trạng thái không có kết quả. |
| Thao tác trên trình duyệt máy tính | Đạt với các trường hợp đã thử | Thử tìm “ca duoi”, từ khóa không tồn tại, xóa tìm kiếm, lọc nhóm gà, trở lại tất cả và xem thêm từ 12 đến 24 món. |
| Giao diện máy tính | Đã kiểm tra | Ảnh đầu trang và tranh mặt tiền tải được. Đã chỉnh vị trí chữ trên bảng hiệu và ghi rõ hình đầu trang là hình minh họa AI; xem lại bằng trình duyệt máy tính. |
| Cú pháp và tài nguyên | Đạt trong phạm vi kiểm tra | Kiểm tra cú pháp hai tệp JavaScript; đối chiếu đường dẫn ảnh, thuộc tính alt, ID và liên kết nội bộ trong HTML. |
| Bản đồ | Đạt theo xác nhận của chủ dự án | Ngày 08/12/2026, chủ dự án xác nhận đã xem được vị trí quán qua website. Trước đó môi trường kiểm thử tự động bị Google yêu cầu xác minh lưu lượng. |
| Nút gọi | Đạt theo xác nhận của chủ dự án | Ngày 08/12/2026, chủ dự án xác nhận chức năng gọi được. Số liên hệ đã cung cấp là 0935 465 305. |
| Giao diện điện thoại | Đã xem ảnh; cần kiểm tra lại | Ngày 08/12/2026 chủ dự án gửi ảnh chụp trên iPhone. Thấy chữ trong khung liên hệ chồng nhau, dấu trang trí thành emoji xanh và thanh đầu trang chật. Đã chỉnh mã; cần chủ dự án xem lại trên iPhone. Ảnh không xác nhận được các thao tác tìm/lọc/xem thêm trên điện thoại. |

## Việc cần làm tiếp

1. Xem lại bản thử sau khi sửa trên iPhone, kiểm tra thanh đầu trang, dấu trang trí, khung liên hệ, tìm/lọc và xem thêm.
2. Ghi nhận các lỗi giao diện trên điện thoại nếu có và kiểm tra lại sau khi sửa.
3. Chủ quán xác nhận giá bán thực tế từng món và ngày hoạt động trước khi đưa website cho khách sử dụng.
4. Ghi lại thiết bị, trình duyệt, bước tái hiện và ảnh chụp khi phát hiện lỗi.

Bản hiện tại là bản xem thử riêng tư. Ảnh món ăn và không gian là hình minh họa AI, không dùng làm bằng chứng về hiện trạng quán.
