# Proposal

## Why

Hôm nay chỉ có 5 thẻ chữ, thẻ nào cũng đẩy người đọc sang bài gốc tiếng Anh. Người dùng muốn liếc là thấy nhiều tin, bấm vào là hiểu ngay giá trị, và chỉ mở bài gốc khi muốn đọc kỹ. Muốn vậy cần AI viết.

## What Changes

- **Bản tin 25 box:** 5 box lớn một hàng cho tin hợp nhất, 20 box nhỏ thành 2 hàng 10. Tiêu đề ngắn, mô tả nhạt hơn ngay dưới, có ảnh.
- **Chi tiết mở ngay trong app:** trên cùng là tiêu đề, con số đáng nhớ và vì sao đáng để ý; dưới là ba ý chính có tô từ khoá, bảng thông tin nhanh, từ khoá; cuối cùng mới là link bài gốc.
- **Tiện hơn:** lọc theo loại tin, tìm trong ngày, đếm số tin đã xem, chuyển tin bằng nút hoặc phím mũi tên.
- **Loại tin:** Model mới, Công cụ, Hướng dẫn, Nghiên cứu, Doanh nghiệp, An toàn, Chính sách, Góc nhìn. Màu theo loại tin. Nhu cầu vẫn dùng để xếp hạng, không hiện thành nhãn.
- **Đọc trang bài gốc và tải ảnh trước,** cho mọi tin từ nguồn có sẵn, không chỉ tin được chọn.
- **BREAKING:** bỏ giới hạn 5 thẻ mỗi ngày. Hạn mức viết tăng từ 24 lên 40 tin mỗi ngày.

Không làm: MCP Sampling (đã bị ngừng khuyến khích), tự động gửi sở thích cho AI. Phần dùng tài khoản Claude đã làm rồi gỡ trước khi merge, theo quyết định 0006 và change `fields-and-bilingual`.

## Capabilities

### New Capabilities
- `news-detail`: nội dung và cách hiện chi tiết một tin, lấy trang bài gốc và ảnh.

### Modified Capabilities
- `daily-cards`: 25 tin, hai cỡ.
- `card-writing`: hạn mức mỗi ngày.
- `interface-design`: màu theo loại tin, thứ bậc thẻ.

## Impact

`collect`, `net`, `cards`, `llm`, `store` (một migration), `api`, `web`. Không thêm thư viện. Làm tiếp trên nhánh của PR #7.
