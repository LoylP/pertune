# claude-code

## Purpose

Gọi Claude Code người dùng đã cài trên máy, chỉ để nhận chữ, và dừng được thật.

## ADDED Requirements

### Requirement: Dùng Claude Code người dùng đã có
App MUST gọi chương trình Claude Code người dùng tự cài và tự đăng nhập, tắt mặc định. App MUST NOT có nút đăng nhập Claude, và MUST NOT đọc hoặc lưu thông tin đăng nhập.

#### Scenario: Chưa cài hoặc chưa đăng nhập
- **WHEN** app không tìm thấy Claude Code hoặc chưa ai đăng nhập
- **THEN** app nói rõ thiếu gì, chỉ cách làm, và mọi phần không cần AI vẫn dùng được

### Requirement: Người dùng chọn lời gọi tính vào đâu
Mặc định lời gọi MUST tính vào tài khoản đang đăng nhập trong Claude Code. Người dùng MUST chọn được API key của riêng họ. Pertune MUST NOT lưu key đó và MUST NOT chuyển nó cho Claude Code khi người dùng chưa chọn. Lời gọi tính tiền MUST nằm trong hạn mức tiền mỗi tháng.

#### Scenario: Máy có API key trong môi trường
- **WHEN** biến `ANTHROPIC_API_KEY` đang được đặt mà người dùng chưa chọn dùng key
- **THEN** lời gọi không nhận key đó

#### Scenario: Chọn dùng API key
- **WHEN** người dùng chọn API key của riêng họ và Pertune được mở với biến đó
- **THEN** lời gọi dùng key, giữ chỗ trong hạn mức tiền trước khi chạy, và hạn mức 0 thì từ chối

#### Scenario: Chọn dùng API key nhưng không có key
- **WHEN** người dùng chọn API key mà Pertune không thấy key
- **THEN** app nói chưa thấy key và chỉ cách đặt, không tự chuyển sang gói Claude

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
