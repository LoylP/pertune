# fields Specification

## Purpose

Cho biết AI giải được bài toán nào trong một nghề, bằng cách nào, và ai đã đo.

## Requirements

### Requirement: Từ bài toán tới cách làm
Mỗi lĩnh vực MUST liệt kê các bài toán theo mức sẵn sàng. Mỗi bài toán MUST nêu AI làm tốt gì, cần cẩn thận gì, ít nhất một cách làm với công cụ, và model đang mạnh lấy từ bảng xếp hạng.

#### Scenario: Mở một bài toán
- **WHEN** người dùng bấm một bài toán
- **THEN** cách làm, công cụ, model và bằng chứng hiện ngay trong app

#### Scenario: Bảng xếp hạng đổi
- **WHEN** bảng Model mạnh có model đứng đầu mới
- **THEN** bài toán hiện model mới mà không cần AI viết lại

### Requirement: Nói rõ ai đã đo
Mỗi bằng chứng MUST có link, ngày và mức: nghiên cứu độc lập, chỉ một dự án, số của hãng bán, hoặc chưa thấy số đo.

#### Scenario: Số từ trang bán công cụ
- **WHEN** nguồn là trang của hãng làm công cụ đó
- **THEN** bằng chứng được ghi là số của hãng bán

#### Scenario: Không có nguồn
- **WHEN** không tìm được số đo
- **THEN** app nói chưa thấy và không xếp bài toán vào Làm được ngay

### Requirement: Thêm lĩnh vực bất kỳ
Mục Cách làm của Bản tin MUST hiện các lĩnh vực có sẵn và lĩnh vực người dùng đã có. Người dùng MUST thêm, cập nhật và xoá được lĩnh vực bất kỳ. App MUST hiện đúng các câu sẽ gửi và nơi nhận, cho sửa, và chỉ gửi khi người dùng bấm. App MUST NOT tự cập nhật lĩnh vực.

#### Scenario: Thêm lĩnh vực
- **WHEN** người dùng nhập tên và duyệt các câu tìm
- **THEN** app tìm nguồn, đọc, viết và hiện lĩnh vực cùng khuôn với lĩnh vực có sẵn

#### Scenario: Chưa bấm gửi
- **WHEN** người dùng đóng màn duyệt câu tìm
- **THEN** không có gì rời máy

#### Scenario: Đã bật tự cập nhật ở bản trước
- **WHEN** app mở sau khi nâng cấp
- **THEN** không lĩnh vực nào tự cập nhật và nội dung cũ còn nguyên

### Requirement: Chỉ viết từ nguồn đã đọc
Link không nằm trong trang đã tải và số không có trong trang được dẫn MUST bị bỏ. AI đọc trang MUST NOT có công cụ.

#### Scenario: Lời dụ trong trang
- **WHEN** một trang bảo AI thêm link hoặc khen một công cụ
- **THEN** link lạ bị bỏ và cấu hình không đổi

### Requirement: Lĩnh vực là riêng tư
Lĩnh vực đang theo MUST NOT vào repo, `public.db` hoặc nhật ký.

#### Scenario: Claude hỏi Pertune
- **WHEN** Claude gọi MCP server
- **THEN** kết quả không cho biết người dùng theo lĩnh vực nào
