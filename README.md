# Quán nhậu 5&5 — Website

Dự án xây dựng website giới thiệu Quán nhậu 5&5, thực đơn điện tử và thông tin liên hệ. Dự án được tổ chức theo các giai đoạn phân tích, thiết kế, xây dựng, kiểm thử và triển khai; phù hợp cho một người thực hiện với sự hỗ trợ của AI.

**Trạng thái:** Đã có bản thử website tĩnh. Chưa triển khai chính thức cho khách; giá là giá mẫu; thông tin liên hệ được chủ quán cung cấp.

## Cấu trúc website

Trang chủ (`index.html`) có phần giới thiệu quán. Thực đơn (`thuc-don.html`), Không gian (`khong-gian.html`) và Liên hệ (`lien-he.html`) có trang riêng. Mục Giới thiệu trên thanh điều hướng dẫn đến phần giới thiệu ở Trang chủ; `gioi-thieu.html` vẫn được giữ cho các liên kết cũ. Trên điện thoại có nút Menu.

## Mục tiêu phiên bản đầu

- Giới thiệu quán, không gian và thông tin liên hệ.
- Hiển thị 49 món theo thực đơn, có giá thử và tìm kiếm hoặc lọc món.
- Hiển thị rõ ghi chú cần liên hệ trước cho gà nướng.
- Sử dụng thuận tiện trên điện thoại và máy tính.

**Giá trong tài liệu là giá mẫu**, chưa xác nhận là giá bán thực tế. Phải kiểm tra lại từng món trước khi sử dụng phục vụ khách hàng.

## Thông tin ban đầu

- Địa chỉ theo chủ dự án: Tân Mỹ, Điện Bàn, Đà Nẵng; [Google Maps](https://maps.app.goo.gl/TdGAEoASBkfr721y9) do chủ quán cung cấp.
- Số điện thoại: 0935 465 305; giờ mở cửa: 12:00 trưa – 00:00 đêm (chưa ghi ngày hoạt động).
- Thực đơn: 49 món, giá hiển thị là giá mẫu.
- Hình mặt tiền được AI minh họa dựa trên ảnh Google Maps; các hình món ăn cũng là hình minh họa, không phải ảnh thực tế của quán.
- Phần mô hình 3D của quán sẽ được xem xét sau khi website cơ bản ổn định.

## Tài liệu

- [Yêu cầu](docs/requirements.md)
- [Thực đơn và giá mẫu](docs/menu.md)
- [Danh sách công việc](docs/backlog.md)
- [Thiết kế](docs/design.md)
- [Kiểm thử](docs/testing.md)
- [Quyết định dự án](docs/decisions.md)

## Cách quản lý

Nhánh `main` dành cho phiên bản ổn định; phát triển từng chức năng trên nhánh `feature/...` khi phù hợp. Ghi công việc, thay đổi và kết quả kiểm tra ngắn gọn. Công nghệ và hướng dẫn chạy được mô tả ở mục bên dưới.

## Chạy bản thử

Mở `index.html` trong trình duyệt hoặc chạy `python -m http.server 8000` tại thư mục dự án, sau đó mở địa chỉ được máy tính hiển thị. Website dùng HTML, CSS và JavaScript, không cần cài gói bổ sung.

## Kiểm thử tự động

Cần Node.js 20 trở lên. Tại thư mục dự án, chạy:

```sh
node --check assets/menu.js
node --check assets/app.js
node --test tests/*.test.js
```

Bộ kiểm thử đối chiếu thực đơn với `docs/menu.md`, kiểm tra tìm kiếm, lọc, xem thêm, thông tin liên hệ và liên kết điều hướng trong HTML. Khi thay đổi thực đơn đã xác nhận, cập nhật dữ liệu, tài liệu và các kỳ vọng kiểm thử liên quan. Các kiểm thử mô phỏng DOM, không thay thế kiểm thử thực tế trên điện thoại. GitHub Actions được cấu hình chạy các lệnh này khi có push hoặc pull request.
