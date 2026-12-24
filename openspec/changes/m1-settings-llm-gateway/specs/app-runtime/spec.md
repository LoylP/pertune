# Spec Delta

## MODIFIED Requirements

### Requirement: Trang trạng thái trung thực
Trang đầu MUST hiện app có đang chạy không, phiên bản, và nói rõ phần nào đã dùng được, phần nào chưa có. Trang MUST dùng được bằng bàn phím và hiển thị đúng dấu tiếng Việt.

#### Scenario: Backend đang chạy
- **WHEN** người dùng mở trang đầu
- **THEN** trang hiện trạng thái đang chạy và phiên bản lấy từ backend

#### Scenario: Backend không trả lời
- **WHEN** trang không lấy được trạng thái
- **THEN** trang báo mất kết nối và cách mở lại app, không hiện trạng thái đang chạy

#### Scenario: Mới có Settings
- **WHEN** app chưa có thu thập tin và thẻ
- **THEN** trang đầu nói rõ điều đó và có đường tới Settings
