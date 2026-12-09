# Thiết lập bản thử riêng Quán 5&5

Đây là overlay dành riêng cho môi trường thử **chỉ chủ tài khoản truy cập**. Không dùng để triển khai công khai hoặc xử lý đơn thật. Các tệp bổ sung được đặt trên nền bản ghép ở `prototype/tich-hop-sites` cùng starter Sites 1.1.7. Không áp dụng migration `0002` hai lần; các migration đã áp dụng phải được giữ nguyên.

## Nội dung

- `drizzle/0002_misty_khan.sql` tạo một ô quyền nhân viên thử; `worker/index.ts` đọc quyền này khi xử lý API quản lý và nhận đơn.
- Endpoint `/api/setup-staging` **mặc định tắt**; chỉ chạy khi `STAGING_BOOTSTRAP_ENABLED` bằng `true`, có identity do Sites xác thực và yêu cầu cùng nguồn. Nó nhập 49 món bằng hàm `seedInitialMenu` đã kiểm tra nguồn, và gắn identity đầu tiên vào một ô nhân viên duy nhất. Khi đã có quyền, chỉ identity đó mới có thể chạy lại; nếu marker thiếu hoặc DB có dữ liệu không xác định thì dừng.
- Endpoint này chỉ an toàn để thử trong Site đã xác nhận là owner-private; không dùng xác thực header tự nhận trên host không có Sites dispatch. Không bật khi Site công khai hoặc có người xem khác. Sau khởi tạo phải tắt biến và triển khai lại rồi kiểm tra thực tế. Một mã QR bàn không chứng minh người dùng có mặt tại bàn.

## Kết quả hiện tại

Site thử riêng đã được tạo và migration D1 đã chạy. Dữ liệu `dishes` đã được nhập 49 món giá mẫu qua kênh dịch vụ được cấp phép cho Site riêng; `staging_staff_access` vẫn rỗng vì lựa chọn tài khoản đăng nhập chưa hoàn tất. Endpoint nhập tạm đã được gỡ sau khi hoàn tất. Biến `STAGING_BOOTSTRAP_ENABLED` đã chuyển thành `false` và phiên bản được triển khai lại với revision cấu hình mới. Website cũ không bị thay đổi.

Đã build; trên D1 local mới, kiểm tra khởi tạo 49 món, yêu cầu không có identity/sai Origin/bởi ID khác, chạy lại không nhân đôi, thêm/ẩn món, gửi lại đơn, thay giá, xác nhận và kết thúc bàn 20. Kiểm tra riêng sau khi tắt cờ: endpoint trả 404 và tài khoản thử đã gắn vẫn xem được danh sách bàn. Danh tính trong kiểm thử là giả lập, không chứng minh xử lý identity thật hay khả năng chặn giả mạo header của Sites.

Cần xác nhận đúng tài khoản chủ sở hữu trước khi thiết lập lại trong môi trường private; tiếp đó kiểm tra đăng nhập thật, đồng bộ thiết bị, bảo vệ đơn giả, khôi phục/sao lưu và giá thật. Chưa có QR chuyển khoản, thanh toán hay đối soát. Không cung cấp QR thử cho khách.
