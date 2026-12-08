# Prototype backend quản lý thực đơn — Quán nhậu 5&5

Đây là **mã nền độc lập**, chưa được kết nối với website, chưa triển khai và chưa lưu dữ liệu thật. Có giao diện quản trị sơ bộ trong `ui/`, nhưng chưa được nối vào Site hoặc kiểm thử trên trình duyệt. Không dùng để báo rằng chức năng quản lý đã hoạt động. Website hiện tại vẫn sử dụng dữ liệu tĩnh.

## Mục tiêu

API phục vụ khách xem món đang hiện; chủ quán có thể xem danh sách đầy đủ, thêm, sửa, ẩn hoặc hiện món sau khi đăng nhập. Dữ liệu được lưu trên Cloudflare D1 qua binding `DB`. Không có chức năng xóa vĩnh viễn hoặc tải ảnh ở phiên bản nền này.

Schema có trạng thái `sample` (giá mẫu) hoặc `actual` (giá đã xác nhận). Giá mới mặc định là giá mẫu; nếu chỉ thay đổi giá qua API, trạng thái trở lại giá mẫu cho đến khi xác nhận. Trang khách hiện tại chưa sử dụng trường này vì chưa kết nối API. Chưa có sao lưu, phục hồi hay kiểm thử đồng bộ giữa thiết bị.

## Chạy kiểm thử cục bộ

Cần Node.js 24 (các kiểm thử sử dụng `node:sqlite`), không cần cài thư viện:

```sh
node --check src/menu-api.mjs
node --check src/seed-menu.mjs
node --check ui/admin.js
node --test tests/*.test.mjs
```

Kiểm thử API dùng SQLite trong bộ nhớ với adapter có giao diện gần D1; kiểm thử giao diện dùng DOM và API giả lập. Chúng kiểm tra dữ liệu, quyền, nguồn yêu cầu, xung đột cập nhật, ẩn/hiện món, trạng thái giá và khởi tạo một lần. Đây **không** phải kiểm thử Cloudflare D1, Sites dispatch, trình duyệt thật hoặc dữ liệu tồn tại sau khi triển khai.

## Giao diện quản lý sơ bộ

`ui/index.html`, `ui/admin.css` và `ui/admin.js` là giao diện cho thao tác xem, thêm, sửa, đổi trạng thái giá và ẩn/hiện món. Khi sửa giá đã xác nhận, giao diện chuyển lại sang giá mẫu để người quản trị xác nhận giá mới. Giao diện gọi các đường dẫn `/api/admin/dishes` cùng nguồn, dùng nội dung văn bản an toàn và cần một server có API đã cấu hình. Không có chức năng tải ảnh. Chưa tích hợp vào Site và chưa thử bằng trình duyệt; các bài kiểm thử giao diện hiện dùng DOM và API giả lập.

## API dự kiến

| Phương thức và đường dẫn | Quyền | Mục đích |
|---|---|---|
| `GET /api/menu` | Đọc công khai khi Site cho phép | Trả danh sách món đang hiện. |
| `GET /api/admin/dishes` | Quản trị | Xem cả món ẩn và phiên bản. |
| `POST /api/admin/dishes` | Quản trị | Thêm món; cần JSON và Origin cùng website. |
| `PATCH /api/admin/dishes/:id` | Quản trị | Sửa hoặc đổi `visible`; cần JSON, Origin cùng website và `revision` hiện tại. |

Ví dụ dữ liệu tạo món: `{"name":"Gà hấp hành","price":130000,"priceStatus":"sample","category":"gà","note":"","visible":true}`. Giá là số nguyên theo đồng; `priceStatus` là `sample` hoặc `actual`. Nhóm chấp nhận: `bò`, `gà`, `cá_hải_sản`, `ốc_ếch`, `rau`, `khác`. Khi cập nhật, chỉ gửi `revision` cùng các trường muốn đổi; dữ liệu đã bị người khác sửa trả 409 để tránh ghi đè.

## Xác thực và ranh giới tin cậy

- API quản trị lấy `oai-authenticated-user-id` do **Sites dispatch** xác thực và thêm vào request; `ADMIN_USER_IDS` là danh sách ID quản trị theo Site, phân cách bằng dấu phẩy, được đặt ở cấu hình chạy phía server. Không có ID mặc định hoặc mật khẩu trong mã.
- ID này là ID **theo từng Site**, không phải account ID, email, hay token dịch vụ. Chưa có quy trình thiết lập ID quản trị cụ thể trong prototype; phải lấy ID từ một phiên đăng nhập thật qua lớp server đáng tin cậy, kiểm tra kỹ trước khi cấu hình. Không ghi ra trình duyệt, source, GitHub hoặc log.
- API từ chối truy cập nếu không có identity, không có danh sách quản trị hoặc ID không được phép. Mọi thao tác thay đổi bắt buộc JSON và Origin cùng nguồn.
- **Không được đưa thẳng server này lên một host mà client tự đặt được header identity.** Chỉ tin header sau khi xác minh cổng tiếp nhận xóa header do client gửi và chính nền tảng xác thực, chèn lại chúng. Cần kiểm thử điều này trên môi trường Sites thật; trong kiểm thử local, header chỉ là giả lập.
- Endpoint viết yêu cầu origin; cần kiểm tra origin thực tế khi đưa qua Sites/proxy. Phản hồi sử dụng `Cache-Control: no-store`.
- Sign in with ChatGPT xác lập danh tính; việc xác minh danh sách admin là một bước server riêng. Không nới quyền Site hoặc công khai chức năng quản trị chỉ để thử.

## Khởi tạo 49 món — chưa chạy trên Site

`src/seed-menu.mjs` cung cấp hàm `seedInitialMenu(db, source)` cho một bước khởi tạo có kiểm soát phía server; hàm **không được gắn vào endpoint công khai hoặc chạy tự động mỗi lần khách xem menu**. `source` là nội dung UTF-8 của đúng `assets/menu.js` đã xác nhận, được đưa vào môi trường chạy đáng tin cậy qua quy trình tích hợp. Hàm đọc JSON trong file, không thực thi JavaScript. Bản chụp dùng kiểm thử tại `fixtures/menu.js` khớp Git blob `1e99096e5018739a670a20708070ee848c023771` và SHA-256 `f9fc0028ad7bedf47bbb7c8f7122829c90afa39c3f0b4beda30fc0b79356abd5`; nếu nguồn thay đổi, phải đối chiếu và lập kế hoạch seed mới thay vì tự nhập.

1. Áp dụng ba migration schema trong môi trường thử, theo đúng thứ tự; migration thứ ba đặt các giá đã có thành giá mẫu. Sau đó cung cấp nguồn thực đơn đã xác nhận cho `seedInitialMenu` bằng một tác vụ quản trị riêng được bảo vệ; prototype chưa có lệnh kết nối D1 thật.
2. Hàm kiểm tra 49 mã và tên không trùng, nhóm, ghi chú gà nướng, giá mẫu và SHA-256. D1 `batch()` ghi marker cùng 49 món trong một giao dịch. ID nhập có dạng `legacy-001` đến `legacy-049`.
3. Kết quả `initialized` nghĩa là đã nhập 49 món; `already_initialized` là marker đã tồn tại nên không nhập lại; `not_empty` là cơ sở dữ liệu có món nhưng chưa có marker, dừng để kiểm tra thủ công.
4. Những lần chạy lại sau khi đã khởi tạo không sửa giá, không hiện lại món đã ẩn và không phục hồi món đã xóa. Marker phải được sao lưu và khôi phục **cùng dữ liệu**; nếu xóa marker hoặc khôi phục dữ liệu/marker không đồng bộ, cơ chế này không thể suy ra lịch sử và không bảo đảm chống nhập lại.

Kiểm thử local mô phỏng D1 batch bằng một transaction SQLite. Đã kiểm tra nhập hai lần, sửa giá/ẩn/xóa rồi chạy lại, cơ sở dữ liệu không rỗng, lỗi giữa chừng rollback và hai lần gọi local. Điều này chưa xác nhận hành vi đồng thời thực tế trên D1 hay quá trình vận hành/khôi phục trên Site. Cách D1 `batch()` áp dụng một transaction được mô tả tại [Cloudflare D1 Database API](https://developers.cloudflare.com/d1/worker-api/d1-database/).

## Tích hợp vào dự án

1. Chuẩn bị bản chuyển đổi Site tĩnh sang ứng dụng có Worker **trong bản thử riêng**, giữ toàn bộ trang, tài nguyên, project ID và phạm vi truy cập của Site. Dùng starter phù hợp, giữ tích hợp Sites; không thay thế hoặc triển khai ghi đè Site hoạt động trước khi kiểm tra.
2. Khai báo D1 `DB`; chuyển schema mẫu sang quy trình migration của starter. Migration chỉ tạo schema. Chạy migration local; kiểm tra, rồi triển khai migration theo quy trình Sites. Backup, theo dõi trạng thái migration; migration đã áp dụng là bất biến.
3. Tích hợp bước nhập 49 món ở trên **riêng với migration** trong môi trường thử. Xác thực nguồn, trạng thái marker và bảng hiện tại; các giá nhập ban đầu đều là giá mẫu. Prototype chưa có lệnh kết nối D1 thật hoặc cơ chế sao lưu/khôi phục.
4. Kết nối route Worker với API mẫu và thiết lập quyền admin an toàn. Tích hợp và kiểm thử giao diện quản trị sơ bộ; kết nối trang khách `thuc-don` đọc cùng API, giữ tìm/lọc/xem thêm và xử lý tải/lỗi. Chưa có kết nối nào trong bước này.
5. Kiểm tra có và không có quyền, nhiều phiên làm việc, thao tác ẩn/hiện, giá, dữ liệu sau khi tải lại và trên thiết bị khác. Xác nhận ảnh và các nút liên hệ, header, dữ liệu mẫu. Chỉ sau đó mới cân nhắc triển khai bản mới.

Không thay đổi audience hiện tại trong quá trình thử. Trước khi một Site có phần đọc công khai và phần ghi quản trị được dùng thực tế, cần rà soát bảo mật, phân quyền, sao lưu, khôi phục và tính sẵn có.
