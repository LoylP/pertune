# claude-code

## Purpose

Gọi Claude Code người dùng đã cài trên máy, chỉ để nhận chữ, và dừng được thật.

## ADDED Requirements

### Requirement: Dùng Claude Code người dùng đã có
App MUST gọi chương trình Claude Code người dùng tự cài và tự đăng nhập, tắt mặc định. App MUST NOT có nút đăng nhập Claude, và MUST NOT đọc hoặc lưu thông tin đăng nhập.

#### Scenario: Chưa cài hoặc chưa đăng nhập
- **WHEN** app không tìm thấy Claude Code hoặc chưa ai đăng nhập
- **THEN** app nói rõ thiếu gì, chỉ cách làm, và mọi phần không cần AI vẫn dùng được

#### Scenario: Máy có API key trong môi trường
- **WHEN** biến `ANTHROPIC_API_KEY` đang được đặt
- **THEN** lời gọi không nhận key đó

### Requirement: Claude chỉ trả chữ
Lời gọi MUST chạy không công cụ, không MCP, không cấu hình riêng, không lưu phiên, trong thư mục trống. Nội dung MUST NOT nằm trong tham số lệnh.

#### Scenario: Nội dung bảo Claude mở file
- **WHEN** nội dung gửi đi yêu cầu đọc file hoặc chạy lệnh
- **THEN** không file nào được đọc và không lệnh nào chạy

### Requirement: Dừng thật
Dừng MUST tắt tiến trình đang chạy trong vòng 3 giây và giữ các mục đã nhận trọn. App tắt thì MUST NOT còn tiến trình con.

#### Scenario: Dừng giữa chừng
- **WHEN** Claude đã trả 2 mục và người dùng bấm Dừng
- **THEN** 2 mục còn đó, tiến trình không còn, và app nói phần đã chạy có thể vẫn bị tính

#### Scenario: Claude Code trả kết quả lạ
- **WHEN** kết quả không đúng khuôn
- **THEN** app báo lỗi kèm bản Claude Code đang cài và không tự gọi lại
