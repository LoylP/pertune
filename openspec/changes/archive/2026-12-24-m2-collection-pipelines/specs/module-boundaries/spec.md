# module-boundaries

## ADDED Requirements

### Requirement: Luật kết nối nằm một chỗ
`net` MUST giữ luật kết nối ra Internet cho `llm` và `collect`, và MUST NOT import module nào khác của Pertune. Phần giữ dữ liệu riêng tư MUST NOT import `net`.

#### Scenario: Phần riêng tư dùng net
- **WHEN** `store` import `net`, dù trực tiếp hay qua module khác
- **THEN** kiểm tra ranh giới thất bại

#### Scenario: collect tự mở kết nối
- **WHEN** `collect` import thẳng một thư viện HTTP thay vì `net`
- **THEN** kiểm tra ranh giới thất bại
