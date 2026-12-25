# spending-limit

## ADDED Requirements

### Requirement: Hạn mức token cho Claude Code
Lời gọi Claude Code MUST nằm trong hạn mức token mỗi tháng, ban đầu 200.000, người dùng đổi được. Cổng MUST giữ chỗ số token ước tính trước khi gọi.

#### Scenario: Chạm hạn mức
- **WHEN** số token còn lại không đủ cho lần gọi
- **THEN** app không gọi, nói còn bao nhiêu và chỉ chỗ đổi hạn mức

#### Scenario: Bị dừng giữa chừng
- **WHEN** người dùng dừng và Claude Code không báo số token
- **THEN** app ghi số ước tính từ phần đã gửi và đã nhận, và ghi rõ là ước tính

#### Scenario: Gói Claude hết lượt
- **WHEN** Claude Code báo gói của người dùng đã hết lượt
- **THEN** app nói đúng lý do đó, không nói là hết hạn mức của Pertune
