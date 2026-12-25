# news-detail Specification

## Purpose

Hiểu một tin ngay trong app mà không để lộ người dùng đã đọc tin nào.

## Requirements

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
