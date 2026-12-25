# module-boundaries

## MODIFIED Requirements

### Requirement: Xếp hạng tách khỏi phần gọi LLM
Trong `cards`, phần xếp hạng MUST NOT chạm tới `llm`.

#### Scenario: Phần xếp hạng gọi LLM
- **WHEN** phần xếp hạng import `llm`
- **THEN** kiểm tra ranh giới thất bại

## ADDED Requirements

### Requirement: Quy tắc là hàm thuần
`capture` và `plan` MUST NOT import thư viện mạng, `store`, `llm`, `collect`, `net` hoặc thư viện chạy chương trình khác.

#### Scenario: Quy tắc đọc CSDL
- **WHEN** `plan` import `store`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Phần lấy tin không biết việc của người dùng
Phần nối pipeline và Bản tin MUST NOT import phần nối việc, ghi chú và lịch. Nút Thành việc MUST đi từ phía việc sang tin, không ngược lại.

#### Scenario: Pipeline đọc việc
- **WHEN** phần nối pipeline import phần nối việc
- **THEN** kiểm tra ranh giới thất bại

## REMOVED Requirements

### Requirement: Phần viết không nhận dữ liệu riêng tư
**Reason**: Phần AI viết thẻ và gom câu chuyện bị gỡ.
**Migration**: M6 đặt luật mới cho phần AI đọc dữ liệu riêng tư.
