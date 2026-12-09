# Prototype API đơn bàn dùng chung

Đây là phần API thử cho Cloudflare Worker và D1, chưa được đưa lên website đang hoạt động và chưa sẵn sàng vận hành thật. Kết nối với cùng bảng `dishes` của prototype quản lý món. Các giao diện và phần ghép Worker nằm trong `prototype/tich-hop-sites`; prototype Node cũ vẫn độc lập.

- Khách gửi món theo bàn 1–20; mỗi món gồm ID, số lượng, ghi chú và giá/trạng thái giá mà khách vừa thấy. Worker so sánh giá và trạng thái hiển thị ngay trong D1 batch; nếu giá đã thay đổi hoặc món ẩn thì từ chối, không tạo đơn.
- Đơn, lượt bàn và các dòng món được ghi trong cùng batch; mỗi món giữ tên và giá tại thời điểm gửi. `requestId` chống tạo đơn trùng khi cùng yêu cầu được gửi lại; một ID dùng cho dữ liệu khác trả 409.
- Nhân viên chỉ xem/xác nhận/từ chối/kết thúc khi có ID được phép trong `ADMIN_USER_IDS`; thay đổi yêu cầu Origin cùng nguồn. Dựa vào header của Sites **chỉ sau khi xác minh Sites loại header do client giả mạo và chèn identity xác thực**. Không được triển khai API trên host cho phép client tự gửi header này.
- Bàn chỉ kết thúc khi có món đã nhận và không có đơn chờ. Kết thúc không đồng nghĩa với xác nhận thanh toán.

`migrations/0001_orders_prototype.sql` chỉ dùng với kiểm thử SQLite độc lập. Bản ghép Sites sử dụng migration Drizzle riêng (`drizzle/0001_ancient_mockingbird.sql`); không áp dụng cả hai vào cùng một database.

## Kiểm thử

Chạy `node --test shared-order/tests/*.test.mjs` từ thư mục `prototype/goi-mon-theo-ban` bằng Node 24. Fixture SQLite mô phỏng giao diện D1 batch, không chứng minh hành vi đồng thời thực trên hạ tầng. Bộ kiểm thử bao gồm sai quyền/Origin, bàn 20, đơn trùng, thay đổi giá/món ẩn, snapshot, rollback và kết thúc bàn. Tại bản tích hợp, đã chạy thêm kiểm thử HTTP trên Wrangler D1 cục bộ; identity vẫn là giả lập.

Trước khi sử dụng: xác minh đăng nhập và quyền thật; thiết lập ID quản trị qua kênh tin cậy; chống đơn giả/giới hạn lạm dụng, sai bàn và xung đột vận hành; seed D1 thật an toàn; sao lưu/khôi phục; kiểm thử liên thiết bị, bản in và kết nối; thiết lập giá thực; hoàn thiện thanh toán. QR số bàn không chứng minh người gửi đang có mặt. Chưa có QR thanh toán hay xác nhận tiền về.
