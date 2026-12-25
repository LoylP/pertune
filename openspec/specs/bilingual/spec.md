# bilingual Specification

## Purpose

Giao diện có tiếng Việt và tiếng Anh, nội dung thiếu một thứ tiếng thì hiện thứ tiếng còn lại.

## Requirements

### Requirement: Đọc hai ngôn ngữ
App MUST hiện nút, menu và Cách làm bằng một ngôn ngữ người dùng chọn, Việt hoặc Anh. Lời người dùng ghi và tiêu đề tin MUST giữ nguyên ngôn ngữ gốc.

#### Scenario: Đổi cách xem
- **WHEN** người dùng chọn tiếng Anh
- **THEN** nút, menu và Cách làm chuyển sang tiếng Anh ngay, việc và ghi chú không đổi

#### Scenario: Thiếu một ngôn ngữ
- **WHEN** một cách làm chỉ có một thứ tiếng
- **THEN** app hiện bản đó và không để ô trống

### Requirement: Giao diện đủ hai thứ tiếng
Mọi chữ của app MUST có tiếng Việt và tiếng Anh.

#### Scenario: Thiếu bản dịch
- **WHEN** một chữ mới chỉ có một thứ tiếng
- **THEN** kiểm tra chung thất bại
