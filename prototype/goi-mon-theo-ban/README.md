# Gọi món theo bàn — bản thử cục bộ

Đây là prototype độc lập cho Quán nhậu 5&5. Bản thử chạy trên một máy, dùng dữ liệu SQLite tại máy đó; chưa được kết nối hoặc triển khai lên website đang hoạt động. Không sử dụng để nhận đơn thật, thanh toán thật hay cung cấp cho khách. Số bàn là 20 theo thông tin chủ quán; giá vẫn là dữ liệu thử.

## Những gì đã làm

- Khách mở `/?ban=1` đến `/?ban=20`, chọn món từ 49 món mẫu, số lượng và ghi chú, gửi yêu cầu.
- Cùng một mã yêu cầu được gửi lại sẽ không tạo thêm đơn trùng; các đơn mới được gộp theo lượt ăn của bàn.
- Nhân viên mở `/nhan-don`, nhập mã thử, xem đơn, xác nhận hoặc từ chối. Chỉ các đơn được xác nhận mới tính vào tổng.
- Xem/in hóa đơn thử khi không còn đơn chờ; kết thúc lượt ăn thử để bàn bắt đầu lượt mới. Món và giá được chụp lúc gửi đơn; giá mẫu do server quyết định, không tin giá từ client.
- Trang `/qr-ban` sinh và cho in 20 mã QR bàn thử. Mỗi mã chứa đường dẫn tới bàn tương ứng trên địa chỉ cục bộ; các mã này chỉ mở được trên máy đang chạy server, không dùng để đặt tại quán hoặc quét bằng điện thoại khác. Mã chỉ xác định bàn, không chứng minh người quét đang ngồi tại bàn.
- Chưa có QR ngân hàng, thanh toán, tự động xác nhận chuyển khoản, sao lưu, hay cài đặt giá thực tế. Gọi món hiện dùng danh sách tĩnh độc lập, chưa đồng bộ với prototype quản lý thực đơn. Chưa thực hiện xác thực nhân viên thật hoặc kết nối qua nhiều thiết bị.

## Chạy thử trên máy phát triển

Cần Node.js 24. Tại thư mục này (bash):

```sh
export STAFF_KEY='thay-bang-ma-thu-it-nhat-12-ky-tu'
node server.mjs
```

Mở `http://127.0.0.1:4188/?ban=1` để giả lập khách ở bàn 1; mở `http://127.0.0.1:4188/nhan-don` để giả lập nhân viên trên cùng máy; mở `http://127.0.0.1:4188/qr-ban` để xem và in các mã QR thử. `STAFF_KEY` phải tự đặt, không dùng mã mẫu. Server chỉ lắng nghe trên loopback. Không đưa khóa vào mã nguồn hoặc GitHub. Tệp `demo.sqlite` chứa đơn thử và không được commit.

Kiểm thử `node --test tests/*.test.mjs`: chạy trên CSDL tạm và kiểm tra quyền giả lập, món/giá, gửi lặp, đơn chờ/đã nhận/từ chối, tổng tiền, kết thúc và mở lượt bàn mới. Bộ kiểm thử QR cũng kiểm tra URL, cấu trúc mã và nếu máy có Python 3 và libzbar thì giải mã độc lập cả 20 mã. Nếu thiếu libzbar, bài giải mã được bỏ qua và cần kiểm tra quét riêng. Chưa kiểm thử trình duyệt thật, bản in thực tế, thiết bị điện thoại hoặc dịch vụ thanh toán.

## Còn lại trước khi dùng tại quán

1. Kết nối cùng nguồn dữ liệu thực đơn quản lý; xác nhận giá thật và danh sách bàn.
2. Chuyển sang hệ thống nhiều thiết bị có xác thực/phân quyền nhân viên, xác nhận danh tính đáng tin cậy, cơ chế chống gửi đơn giả/lạm dụng từ QR, quản lý bàn và thay đổi trạng thái có kiểm soát. Mã QR bàn không phải chứng minh khách đang thực sự ngồi tại bàn.
3. Tạo mã QR bàn từ tên miền thực tế; kiểm thử nhiều thiết bị, gọi thêm, rớt mạng/gửi lại, đơn trùng, đơn sai, in ấn và kết thúc bàn. Hoàn thiện sao lưu/khôi phục và bảo vệ dữ liệu.
4. Xác định tài khoản nhận tiền, định dạng QR phù hợp và luồng thu ngân. Việc in QR hoặc khách quét QR không chứng minh tiền đã về; xác nhận thủ công sau khi kiểm tra giao dịch hoặc dùng dịch vụ đối soát đáng tin cậy nếu triển khai sau.

## Nguồn thư viện QR

`vendor/qrcode.mjs` lấy từ dự án [QR Code Generator của Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator), tệp `js/dist/qrcode.mjs` (Git blob `444522524987df3a4e37c2a5150dc5c8a052bd44`), theo giấy phép MIT được giữ tại `vendor/QRCODE-LICENSE`.
