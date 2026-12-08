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
| Giao diện điện thoại | Đạt đối với các phần thể hiện trong ảnh | Ngày 08/12/2026 chủ dự án gửi ảnh chụp lại trên iPhone sau khi sửa: nút ở đầu trang gọn, dấu trang trí không còn thành emoji xanh, chữ trong khung liên hệ không còn chồng nhau. Các ảnh không thể xác nhận thao tác tìm, lọc và xem thêm trên điện thoại hoặc các kích thước màn hình khác. |

## Việc cần làm tiếp

1. Thử thao tác tìm món, lọc nhóm và xem thêm trên điện thoại; ghi kết quả.
2. Ghi nhận các lỗi giao diện trên điện thoại nếu có và kiểm tra lại sau khi sửa.
3. Chủ quán xác nhận giá bán thực tế từng món và ngày hoạt động trước khi đưa website cho khách sử dụng.
4. Ghi lại thiết bị, trình duyệt, bước tái hiện và ảnh chụp khi phát hiện lỗi.

Bản hiện tại là bản xem thử riêng tư. Ảnh món ăn và không gian là hình minh họa AI, không dùng làm bằng chứng về hiện trạng quán.

## Bộ kiểm thử chạy lại

Bổ sung ngày 08/12/2026: chạy `node --check assets/menu.js`, `node --check assets/app.js` và `node --test tests/*.test.js` tại máy thực thi: **7 trường hợp đạt, 0 thất bại**. Bộ kiểm thử dùng Node.js và DOM mô phỏng; bao gồm đối chiếu 49 món với tài liệu, tìm không dấu, lọc gà, xem thêm, trạng thái rỗng và liên kết liên hệ. Đây không phải kết quả kiểm thử tương tác thực tế trên điện thoại. Cấu hình GitHub Actions đã được thêm; trạng thái chạy xem trong tab Actions của repository.

## Chữ tiếng Việt trên máy tính

Ngày 08/12/2026: chủ dự án xác nhận ảnh lỗi dấu và khoảng cách chữ, như “nhiều”, “một cuộc hẹn vui” và “cùng ngồi lại”, được chụp trên máy tính. Trước đó đã hiểu nhầm thành lỗi trên iPhone và chỉ đổi phông cho màn hình nhỏ. Đã đổi phông cho tiêu đề và chữ trên ảnh trên mọi kích thước, đồng thời bỏ khoảng cách chữ âm tại các vị trí liên quan. Trên trình duyệt kiểm thử máy tính, các ví dụ hiển thị liền dấu; cần chủ dự án kiểm tra lại trên máy tính của mình.

## Điều hướng nhiều trang

Ngày 08/12/2026: tách website thành 5 trang. Đã kiểm tra liên kết nội bộ, ID và tài nguyên trên cả 5 trang; thử chuyển từ Trang chủ sang Thực đơn, Không gian, Liên hệ trên trình duyệt máy tính, thử tìm không dấu. Bộ kiểm thử Node cập nhật: 8 trường hợp đạt, 0 thất bại tại máy thực thi. Menu điều hướng điện thoại dùng nút mở/đóng; chưa thử lại trên điện thoại thật với cấu trúc mới.

## Thanh điều hướng khi cuộn

Ngày 08/12/2026: kiểm tra trên trình duyệt máy tính, thanh điều hướng còn ở đầu màn hình sau khi cuộn trang thực đơn; nhấn “Xem toàn bộ thực đơn” vẫn nhìn thấy tiêu đề. CSS có quy tắc cho màn hình nhỏ; chưa thử trên điện thoại thật.

## Giới thiệu trên Trang chủ

Ngày 08/12/2026: chuyển nội dung giới thiệu lên Trang chủ sau phần mở đầu; mục Giới thiệu dẫn đến phần này. Kiểm tra cuộn và bấm mục Giới thiệu trên trình duyệt máy tính. Bộ kiểm thử Node đã điều chỉnh và chạy tại máy thực thi: 8 trường hợp đạt, 0 thất bại.

## Thanh menu gọn hơn

Ngày 08/12/2026: đã bỏ mục Giới thiệu khỏi thanh điều hướng trên các trang; nội dung giới thiệu vẫn ở Trang chủ. Đã kiểm tra thanh điều hướng và mở Thực đơn trên trình duyệt máy tính; bộ kiểm thử Node đã cập nhật và chạy thành công 8 trường hợp. Chưa thử giao diện trên điện thoại thật sau thay đổi này.
