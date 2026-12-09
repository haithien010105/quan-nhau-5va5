# Bản ghép thử website, thực đơn và gọi món

Bản này là overlay thử nghiệm cho Sites Vinext starter 1.1.7, **chưa triển khai và chưa dùng cho quán thật**. Website hiện tại vẫn là bản tĩnh. Bản ghép đọc và ghi món từ chung D1; khách đặt món theo bàn 1–20; nhân viên được allowlist xác nhận/từ chối và xem tổng tạm tính.

Các thư mục sau chép theo cùng đường dẫn lên starter. Trước đó chép các trang/ảnh/CSS website gốc vào `public`, bỏ `public/.openai`. Giữ các tệp gốc không có trong overlay. Ngoài overlay, chép:

- `prototype/quan-ly-thuc-don/src/menu-api.mjs` và `seed-menu.mjs` vào `lib/`.
- `prototype/goi-mon-theo-ban/shared-order/src/orders-api.mjs` vào `lib/`.
- `prototype/goi-mon-theo-ban/vendor/qrcode.mjs` và `QRCODE-LICENSE` vào `vendor/`, đồng thời chép `qrcode.mjs` vào `public/vendor/`.

`db/schema.ts` và `drizzle/0001_*` mở rộng migration `0000` trước đó; không thay đổi lịch sử migration cũ, không áp dụng SQL prototype độc lập vào cùng database. Trạng thái dữ liệu thật và migration production phải được kiểm tra trước khi triển khai. `public/qr-ban/` tạo QR cho đường dẫn `/goi-mon/?ban=N`; bản thử không được in đưa khách.

## Chạy trên cơ sở dữ liệu local mới

Dùng Node 24, cài dependencies của starter theo quy trình Sites và chạy từ thư mục bản ghép. Các lệnh này chỉ cho CSDL local mới, tuyệt đối không dùng script seed SQL cho CSDL thật hoặc đã có dữ liệu.

```sh
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_demonic_doctor_octopus.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_ancient_mockingbird.sql
node tests/prepare-local-seed.mjs
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file /tmp/5va5-orders-seed.sql
node tests/combined-local.test.mjs
```

Kiểm thử dùng ID giả và header giả để chạy local. `combined-local.test.mjs` thêm món và đơn thử rồi ẩn món và kết thúc bàn 20; không chạy trên database thật. SQL fixture local riêng được nhập thủ công, không chứng minh tác vụ `seedInitialMenu` đã được nối tới D1 thật.

## Đã kiểm tra và còn lại

Đã build, chạy hai migration trên Wrangler D1 local, nhập fixture 49 món, và kiểm tra HTTP: trang, menu chung, thêm/ẩn món, đơn bàn 20, gửi lại, từ chối giá cũ, lưu snapshot, xác nhận và kết thúc lượt. Trên trình duyệt local đã mở bàn 20 và gửi một món thử; trang QR hiển thị 20 bàn. Chưa kiểm tra màn hình nhân viên bằng đăng nhập thật, thiết bị khác, quét QR trên điện thoại hay bản in.

Cần xác minh Sites xử lý identity header đáng tin cậy và thiết lập allowlist an toàn; bảo vệ chống spam/đơn sai bàn; kiểm thử đồng thời thực tế, xác thực, khởi tạo dữ liệu D1 thật, sao lưu/khôi phục, đối chiếu dữ liệu và thay giá thực. Chưa có QR thanh toán, xác nhận tiền về, hay thông tin tài khoản nhận tiền. Không triển khai hoặc nới quyền truy cập Site đang hoạt động trước khi hoàn thiện.
