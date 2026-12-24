# stories Specification

## Purpose

Gom nhiều bài cùng bàn một ý, có căn cứ là bài thật, chỉ khi người dùng bật AI.

## Requirements

### Requirement: Câu chuyện có căn cứ
Mỗi câu chuyện MUST có ít nhất 3 bài từ 2 nguồn, và mỗi ý MUST trỏ về bài có thật trong đó.

#### Scenario: AI nêu bài không có
- **WHEN** AI trỏ về một bài không nằm trong danh sách gửi đi
- **THEN** ý đó bị bỏ

#### Scenario: Không có ý ngược lại
- **WHEN** các bài không có ý kiến trái chiều
- **THEN** câu chuyện ghi là chưa thấy, không tự nghĩ ra

### Requirement: Không có AI thì không có câu chuyện
App MUST NOT hiện nhóm bài trùng dưới tên câu chuyện.

#### Scenario: AI tắt
- **WHEN** việc gom câu chuyện đang tắt
- **THEN** Kho nói rõ phần này cần AI và cách bật
