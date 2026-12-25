# module-boundaries

## ADDED Requirements

### Requirement: Phần soạn cho AI không tự ra mạng
`assist` và `runs` MUST NOT import `llm`, `net`, `collect`, `store`, thư viện mạng hoặc thư viện chạy chương trình khác. `api` đưa lời gọi vào.

#### Scenario: assist tự gọi model
- **WHEN** `assist` import `llm`
- **THEN** kiểm tra ranh giới thất bại

### Requirement: Chỉ cổng LLM chạy được Claude Code
Ngoài `llm`, phần nhận dữ liệu riêng tư MUST NOT chạy chương trình khác.

#### Scenario: Phần nối ghi chú chạy chương trình
- **WHEN** phần nối ghi chú trong `api` import thư viện chạy chương trình khác
- **THEN** kiểm tra ranh giới thất bại
