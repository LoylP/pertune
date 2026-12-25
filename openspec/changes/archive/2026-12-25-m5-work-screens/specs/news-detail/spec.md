# news-detail

## MODIFIED Requirements

### Requirement: Hiểu tin ngay trong app
Bấm một tin MUST mở đoạn trích, lý do được chọn, nút Thành việc và link bài gốc ngay tại chỗ.

#### Scenario: Mở một tin
- **WHEN** người dùng bấm một tin
- **THEN** app không mở trang ngoài và không có kết nối nào tới trang báo

#### Scenario: Chưa có bản AI viết
- **WHEN** tin chỉ có chữ gốc
- **THEN** app hiện đoạn trích gốc bằng ngôn ngữ gốc

#### Scenario: Nguồn không có đoạn trích
- **WHEN** nguồn chỉ có tiêu đề
- **THEN** app nói rõ và không bịa phần còn thiếu

## REMOVED Requirements

### Requirement: Đi qua các tin nhanh
**Reason**: Danh sách mở tại chỗ nên không còn cửa sổ chi tiết để chuyển qua lại.
**Migration**: Phím Tab và Enter đi qua và mở từng tin.

### Requirement: Tải bài và ảnh không để lộ lựa chọn
**Reason**: Bản tin không hiện ảnh, và không còn AI đọc cả bài.
**Migration**: Pipeline tải trang và ảnh dừng. Ảnh đã tải xem ở Dữ liệu cũ.
