# notes Specification

## Purpose

Giữ nguyên lời người dùng ghi và biến từng câu thành việc khi họ muốn.

## Requirements

### Requirement: Giữ nguyên lời gốc
Ghi chú MUST được lưu đúng từng ký tự người dùng gõ, và MUST NOT bị thay đổi khi tách thành việc.

#### Scenario: Tách xong
- **WHEN** ba câu của ghi chú đã thành việc
- **THEN** ghi chú vẫn giống lúc ghi

### Requirement: Tách bằng tay
Người dùng MUST biến được từng câu thành việc bằng một lần bấm, với ngày giờ do quy tắc đọc. Việc MUST dẫn về đúng câu gốc.

#### Scenario: Câu có hạn
- **WHEN** người dùng bấm Thành việc ở câu "phải in phiếu kiểm trước chiều mai"
- **THEN** việc mới có hạn hết ngày mai và một giờ đề xuất

#### Scenario: Xem câu gốc
- **WHEN** người dùng chọn một việc sinh ra từ ghi chú
- **THEN** đúng câu đó được tô trong ghi chú
