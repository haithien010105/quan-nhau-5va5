# Bản ghép thử Sites và quản lý thực đơn

Bản này là overlay dùng thử, **chưa triển khai, chưa sẵn sàng sản xuất**. Website thật hiện vẫn dùng dữ liệu tĩnh. Mã trong thư mục này được phát triển với Sites Vinext starter 1.1.7. Trong thử nghiệm, nó được chép lên starter cùng nội dung website tĩnh hiện tại, sau đó ghép API và UI từ `prototype/quan-ly-thuc-don`.

- `db/schema.ts`, `drizzle/` và `.openai/hosting.json`: schema D1 và migration do Drizzle sinh cho CSDL mới; không ghép với ba migration của prototype vào cùng một CSDL.
- `worker/index.ts`: chuyển các đường dẫn API thực đơn đến `lib/menu-api.mjs`; các đường dẫn khác tiếp tục qua Vinext.
- `public/assets/app.js`, `public/thuc-don.html`: trang khách tải thực đơn qua API, báo lỗi nếu không tải được; `public/index.html` không cố định số món. Các trang, ảnh và CSS khác vẫn lấy từ website gốc.
- Giao diện và API lấy từ `prototype/quan-ly-thuc-don/ui` vào `public/admin`, và `src` vào `lib`. Thư mục `lib/seed-menu.mjs` là hàm nhập gốc đã kiểm thử; chưa có tác vụ an toàn triển khai trên D1 thật.
- `tests/local-integration.mjs` chạy Wrangler chỉ trên loopback và dùng danh tính giả lập `local-test-owner`. Nó cần bản build và CSDL thử có đúng 49 món đang hiện; tạo một món kiểm thử rồi ẩn đi. Tuyệt đối không chạy với dữ liệu thật.

## Tái dựng thử nghiệm

Dùng starter Sites phù hợp, cài dependencies theo hướng dẫn starter; chép website gốc vào `public` (bỏ `public/.openai`), chép các file overlay cùng đường dẫn và chép UI/API ở trên. Giữ đầy đủ asset từ website gốc. Sau đó build và tạo CSDL cục bộ:

```sh
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_demonic_doctor_octopus.sql
node tests/prepare-local-seed.mjs
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file /tmp/5va5-local-test-seed.sql
node tests/local-integration.mjs
```

File SQL khởi tạo ở `/tmp` chỉ dùng một lần trên database thử hoàn toàn mới, không dùng cho môi trường thật hoặc cơ sở đã có dữ liệu. Hàm nhập `seedInitialMenu` có cơ chế marker và không ghi đè, nhưng chưa được nối vào quy trình seed D1 thật; kiểm thử cục bộ vừa qua sử dụng fixture SQL riêng, không chứng minh seed D1 thật an toàn.

## Đã kiểm tra và còn lại

Build thành công; Wrangler D1 cục bộ chạy migration, nhập 49 món mẫu và kiểm tra HTTP: các trang, API công khai, thêm/sửa/ẩn/hiện, xung đột phiên bản, 401/403 với identity giả. Chưa kiểm tra giao diện bằng trình duyệt thật hoặc xác thực thực tế trên Sites. Trước khi dùng thật cần kiểm chứng dispatch loại bỏ header identity giả; thiết lập ID admin theo Site qua kênh tin cậy; nối seed an toàn với D1 thật; sao lưu/khôi phục; kiểm tra đồng bộ thiết bị, ảnh món nổi bật khi món bị ẩn, và công bố giá chính thức. Không nới quyền truy cập hay triển khai Site hiện có khi chưa xong các bước này.
