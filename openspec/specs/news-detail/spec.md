# news-detail Specification

## Purpose

Hiểu một tin ngay trong app mà không để lộ người dùng đã đọc tin nào.

## Requirements

### Requirement: Hiểu tin ngay trong app
Bấm một box MUST mở chi tiết ngay trong app theo thứ tự: tiêu đề, điều đáng nhớ và vì sao đáng để ý, ba ý chính có tô từ khoá, thông tin nhanh, rồi link bài gốc.

#### Scenario: Mở một tin
- **WHEN** người dùng bấm một box
- **THEN** app không mở trang ngoài và link bài gốc nằm cuối

#### Scenario: Chưa có bản AI viết
- **WHEN** tin chưa được AI viết
- **THEN** chi tiết hiện đoạn trích gốc và không bịa phần còn thiếu

### Requirement: Đi qua các tin nhanh
Người dùng MUST lọc theo loại, tìm trong ngày, và chuyển sang tin trước hoặc sau mà không đóng chi tiết.

#### Scenario: Chỉ dùng bàn phím
- **WHEN** chi tiết đang mở
- **THEN** phím mũi tên chuyển tin và Esc đóng lại đúng box vừa mở

### Requirement: Tải bài và ảnh không để lộ lựa chọn
Trang bài và ảnh MUST được tải trước cho mọi tin từ nguồn có sẵn, và trình duyệt MUST chỉ lấy ảnh từ app.

#### Scenario: Xem một tin
- **WHEN** người dùng mở chi tiết
- **THEN** không có kết nối nào tới trang báo

#### Scenario: Trang không đọc được
- **WHEN** trang bài từ chối hoặc không có ảnh
- **THEN** app dùng nội dung của nguồn tin và box vẫn đầy đủ
