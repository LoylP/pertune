# quick-capture Specification

## Purpose

Ghi điều đang vướng trong vài giây, ở mọi màn hình, và biến nó thành việc bằng quy tắc trên máy.

## Requirements

### Requirement: Ghi được ở mọi màn hình
Ô ghi nhanh MUST mở được ở mọi màn hình bằng ⌘K, Ctrl+K hoặc nút. Chữ đang gõ MUST được giữ khi đóng nhầm, đổi màn hình hoặc tải lại trang.

#### Scenario: Tải lại khi đang gõ
- **WHEN** người dùng gõ dở rồi tải lại trang
- **THEN** mở ô ghi nhanh lại thấy đúng chữ đó

#### Scenario: Mất kết nối trong chốc lát
- **WHEN** app mất kết nối rồi có lại trong lúc người dùng đang gõ
- **THEN** chữ còn nguyên và ô không bị đóng

### Requirement: Đọc bằng quy tắc
App MUST đọc ngày định làm, hạn, giờ, thời lượng, mức gấp và người bằng quy tắc trên máy, hiện từng mục để sửa trước khi tạo việc. Ngày MUST hiện đủ thứ và ngày tháng.

#### Scenario: Một câu thường ngày
- **WHEN** hôm nay là thứ 3 và người dùng gõ "mai nhớ hỏi anh Nam vụ bản vẽ, chắc mất 30p, gấp trước thứ 6"
- **THEN** app hiểu làm thứ 4, hạn hết thứ 5, 30 phút, gấp, người là anh Nam

#### Scenario: Không chắc
- **WHEN** câu có chữ quy tắc không hiểu
- **THEN** chữ đó nằm lại trong tiêu đề và app không đoán lặng lẽ

#### Scenario: Buổi trong ngày
- **WHEN** người dùng gõ "3h chiều mai"
- **THEN** app hiểu là 15:00 ngày mai

### Requirement: Enter tạo việc, Esc giữ lời
Enter MUST tạo việc với những gì đang hiện. Esc MUST cất nguyên lời gốc vào Ghi chú. Cả hai MUST hoàn tác được. Ô trống thì Esc chỉ đóng.

#### Scenario: Đang ghép dấu
- **WHEN** bộ gõ tiếng Việt đang ghép dấu và người dùng bấm Enter
- **THEN** app không tạo việc

#### Scenario: Dán ghi chú dài
- **WHEN** chữ dài hơn 140 ký tự hoặc có xuống dòng
- **THEN** app coi là ghi chú và lưu vào Ghi chú thay vì tạo một việc

### Requirement: Lệnh và nhắc tới
`/` MUST mở danh sách lệnh, `@` MUST mở danh sách người và việc. Mọi lệnh MUST có nút tương ứng ở nơi khác.

#### Scenario: Ngày và email
- **WHEN** người dùng gõ "25/1" hoặc "a@b.vn"
- **THEN** không danh sách nào mở ra
