# ai-runs

## Purpose

Cho người dùng thấy, duyệt, dừng và chạy tiếp mọi lượt dùng AI.

## ADDED Requirements

### Requirement: Chỉ chạy khi người dùng bấm
Mỗi lần bấm MUST tạo tối đa một lời gọi AI. App MUST NOT gọi AI theo lịch, khi mở trang, hoặc tự gọi lại sau lỗi.

#### Scenario: Để app mở cả ngày
- **WHEN** người dùng không bấm nút AI nào
- **THEN** không có lời gọi nào tới Claude

### Requirement: Thấy trước khi gửi
Trước mỗi lần gửi, app MUST hiện đúng nội dung riêng tư sẽ gửi, nơi nhận và số token ước tính cạnh nút gửi. Thử lại và chạy tiếp MUST được duyệt như một lần gửi mới.

#### Scenario: Sửa sau khi xem
- **WHEN** người dùng sửa ghi chú sau khi app đã hiện nội dung gửi
- **THEN** nội dung cũ không được gửi

### Requirement: Thấy đang làm gì
Lượt chạy MUST hiện từng bước, bước nào dùng quy tắc, bước nào gọi Claude, thời gian và token. App MUST NOT hiện lời suy nghĩ mà Claude không trả về.

#### Scenario: Sang màn khác
- **WHEN** người dùng đổi màn hình hoặc tải lại trang trong lúc chạy
- **THEN** lượt vẫn chạy và mở lại thấy đúng tiến trình

### Requirement: Sửa rồi chạy tiếp
Sau khi dừng, người dùng MUST sửa được yêu cầu và chạy tiếp. Yêu cầu không đổi thì chỉ gửi phần còn lại. Việc đã nhận MUST được giữ.

#### Scenario: Yêu cầu đã đổi
- **WHEN** người dùng đổi yêu cầu rồi chạy tiếp
- **THEN** app gửi lại cả ghi chú, thay các đề xuất chưa nhận và giữ việc đã nhận

#### Scenario: App tắt giữa chừng
- **WHEN** app tắt khi đang chạy
- **THEN** lần mở sau ghi lượt đó là bị ngắt, giữ phần đã xong và cho chạy tiếp

### Requirement: Lịch sử trên máy
Lịch sử MUST cho xem từng lượt, giữ 90 ngày, xoá được, và MUST NOT vào `public.db` hoặc nhật ký.

#### Scenario: Xoá một lượt
- **WHEN** người dùng xoá một lượt
- **THEN** nội dung lượt đó không còn trong CSDL, việc đã nhận từ nó vẫn còn
