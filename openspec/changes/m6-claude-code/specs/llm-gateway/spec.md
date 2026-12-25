# llm-gateway

## ADDED Requirements

### Requirement: PRIVATE chỉ đi khi đã duyệt đúng lần đó
Cổng MUST từ chối dữ liệu PRIVATE trừ khi có một lần duyệt của người dùng cho đúng nội dung, nơi nhận và model đó. Mỗi lần duyệt MUST chỉ dùng được một lần. Settings MUST NOT có cách bỏ bước duyệt.

#### Scenario: Chưa duyệt
- **WHEN** yêu cầu PRIVATE tới bất kỳ hãng nào mà không có lần duyệt
- **THEN** cổng từ chối trước khi mở kết nối hoặc chạy chương trình nào

#### Scenario: Nội dung đổi một chữ
- **WHEN** nội dung khác với nội dung đã duyệt
- **THEN** cổng từ chối

#### Scenario: Dùng lại lần duyệt
- **WHEN** một lần duyệt đã dùng được đưa ra lần nữa
- **THEN** cổng từ chối

### Requirement: Claude Code là nơi nhận trên mạng
Cổng và Settings MUST coi Claude Code là nơi gửi dữ liệu tới Anthropic, dù chương trình chạy trên máy.

#### Scenario: Xem nơi nhận
- **WHEN** app hiện màn duyệt trước khi gửi
- **THEN** nơi nhận ghi rõ là Claude, của Anthropic

## REMOVED Requirements

### Requirement: PRIVATE bị từ chối ở mọi hãng
**Reason**: Người dùng muốn Claude tách ghi chú và ghép tin với việc.
**Migration**: Thay bằng yêu cầu duyệt từng lần ở trên. Không có lần duyệt thì vẫn bị từ chối như cũ.
