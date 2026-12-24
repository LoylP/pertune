# module-boundaries

## ADDED Requirements

### Requirement: Phần viết không nhận dữ liệu riêng tư
Phần viết thẻ và gom câu chuyện MUST chỉ nhận tin công khai. Hồ sơ, hành động và thẻ đã chọn MUST NOT được truyền vào, kể cả qua `api`.

#### Scenario: Truyền hồ sơ qua api
- **WHEN** code đưa hồ sơ hoặc thứ tự thẻ vào phần viết
- **THEN** kiểm tra chung thất bại
