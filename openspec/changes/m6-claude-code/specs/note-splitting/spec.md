# note-splitting

## Purpose

Tách một ghi chú lộn xộn thành các mục để người dùng nhận từng mục.

## ADDED Requirements

### Requirement: Tách ghi chú thành đề xuất
App MUST tách ghi chú thành việc cần làm, vấn đề, đã chốt, còn hỏi và cần theo dõi bằng một lời gọi. Mỗi mục MUST trỏ về câu gốc. Câu không có mục nào MUST hiện ở Chưa phân loại.

#### Scenario: Ghi chú họp lộn xộn
- **WHEN** người dùng tách một ghi chú 7 câu
- **THEN** mỗi câu có ít nhất một mục hoặc nằm ở Chưa phân loại

### Requirement: Không tin số và tên của AI
Ngày, hạn và thời lượng MUST do quy tắc đọc từ câu gốc. Mục có số hoặc tên người không nằm trong câu gốc MUST bị bỏ.

#### Scenario: AI thêm hạn
- **WHEN** Claude ghi hạn thứ 4 cho một câu không nhắc ngày nào
- **THEN** đề xuất không có hạn

### Requirement: Người dùng quyết từng mục
Người dùng MUST nhận, sửa hoặc bỏ được từng mục, và hoàn tác được. Đề xuất MUST trông khác việc đã nhận.

#### Scenario: Chưa nhận
- **WHEN** người dùng rời ghi chú mà chưa nhận mục nào
- **THEN** không việc nào được tạo và đề xuất vẫn còn khi quay lại
