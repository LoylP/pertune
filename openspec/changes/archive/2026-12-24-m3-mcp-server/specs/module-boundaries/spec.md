# module-boundaries

## ADDED Requirements

### Requirement: MCP server không tự ra mạng
Code của `mcp` MUST NOT import trực tiếp thư viện mạng hoặc thư viện chạy chương trình khác.

#### Scenario: Thêm lời gọi mạng vào mcp
- **WHEN** `mcp` import một thư viện HTTP
- **THEN** kiểm tra ranh giới thất bại
