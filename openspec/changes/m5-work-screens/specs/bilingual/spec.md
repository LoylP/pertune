# bilingual

## MODIFIED Requirements

### Requirement: Đọc hai ngôn ngữ
App MUST hiện nút, menu và Cách làm bằng một ngôn ngữ người dùng chọn, Việt hoặc Anh. Lời người dùng ghi và tiêu đề tin MUST giữ nguyên ngôn ngữ gốc.

#### Scenario: Đổi cách xem
- **WHEN** người dùng chọn tiếng Anh
- **THEN** nút, menu và Cách làm chuyển sang tiếng Anh ngay, việc và ghi chú không đổi

#### Scenario: Thiếu một ngôn ngữ
- **WHEN** một cách làm chỉ có một thứ tiếng
- **THEN** app hiện bản đó và không để ô trống

## REMOVED Requirements

### Requirement: Chọn cặp ngôn ngữ
**Reason**: Không còn AI viết tin bằng hai thứ tiếng.
**Migration**: Ngôn ngữ chính đang chọn thành ngôn ngữ của app nếu là Việt hoặc Anh, còn lại là Việt.
