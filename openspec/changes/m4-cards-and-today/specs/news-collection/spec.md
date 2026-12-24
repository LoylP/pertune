# news-collection

## ADDED Requirements

### Requirement: Giữ nội dung cho AI đọc
App MUST giữ tối đa 6.000 ký tự chữ thường mà nguồn gửi kèm, và MUST NOT tải thêm trang gốc.

#### Scenario: Nguồn gửi toàn văn
- **WHEN** RSS chứa bài dài có HTML
- **THEN** app lưu chữ thường đã cắt, trang Tin mới vẫn hiện đoạn trích ngắn
