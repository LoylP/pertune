# news-collection Specification

## Purpose

Lấy tin gốc từ nhiều nguồn mà không cần AI, và giữ cho nội dung lạ không gây hại.

## Requirements

### Requirement: Lấy tin không cần AI
App MUST lấy tin từ các nguồn đang bật mà không gọi LLM và không cần hãng AI nào được kết nối.

#### Scenario: Chưa kết nối AI
- **WHEN** người dùng chưa kết nối hãng nào hoặc đã tắt AI, rồi chạy lấy tin
- **THEN** tin vẫn về và không có lời gọi AI nào

### Requirement: Nguồn độc lập với nhau
Mỗi nguồn MUST có giới hạn thời gian và kích thước riêng. Lỗi ở một nguồn MUST NOT làm mất tin của nguồn khác.

#### Scenario: Một nguồn hỏng, một nguồn treo
- **WHEN** một nguồn trả lỗi và một nguồn không trả lời
- **THEN** tin của các nguồn còn lại vẫn được lưu
- **AND** hai nguồn kia hiện lỗi của chính nó

#### Scenario: Không có tin mới
- **WHEN** nguồn trả lời đúng nhưng không có tin mới
- **THEN** nguồn được ghi là không có tin mới, không phải lỗi

### Requirement: Chỉ kết nối tới địa chỉ công khai
Lấy tin MUST chỉ dùng HTTPS tới IP công khai, và MUST kiểm tra lại ở mỗi lần chuyển hướng.

#### Scenario: Chuyển hướng vào mạng nội bộ
- **WHEN** một nguồn chuyển hướng tới địa chỉ trên máy hoặc mạng nội bộ
- **THEN** app không mở kết nối đó và ghi lỗi cho nguồn

### Requirement: Thêm và bật tắt nguồn
Người dùng MUST thêm được nguồn bằng địa chỉ trang web, RSS hoặc repo GitHub, xem trước rồi mới lưu, và bật, tắt, xoá được.

#### Scenario: Dán địa chỉ trang web
- **WHEN** người dùng dán địa chỉ một trang có khai báo RSS
- **THEN** app tìm ra RSS và hiện vài tin mới nhất để xem trước

#### Scenario: Không tìm thấy RSS
- **WHEN** trang không có RSS
- **THEN** app nói rõ và không lưu nguồn

#### Scenario: Tắt nguồn
- **WHEN** người dùng tắt một nguồn
- **THEN** lần chạy sau không kết nối tới nguồn đó, tin đã lưu vẫn còn

### Requirement: Gộp tin trùng
Tin có cùng link MUST chỉ xuất hiện một lần, kèm mọi nguồn đã đăng.

#### Scenario: Hai nguồn cùng một link
- **WHEN** hai nguồn đăng cùng link, một bên có thêm phần theo dõi `utm_`
- **THEN** trang Tin mới hiện một tin với cả hai nguồn

### Requirement: Nội dung từ Internet là dữ liệu
Tin MUST được gắn nhãn PUBLIC và hiện dưới dạng chữ thường. Nó MUST NOT đổi được cấu hình, tải ảnh hoặc chạy script.

#### Scenario: Tin chứa mã
- **WHEN** tiêu đề hoặc đoạn trích chứa HTML, script, hoặc link không phải `http` hay `https`
- **THEN** app bỏ phần mã, bỏ tin có link không hợp lệ, và không có gì được chạy hay tải thêm

### Requirement: Đọc tin
Trang Tin mới MUST hiện tin mới nhất trước, kèm nguồn, giờ đăng và link, lọc được theo nguồn và tìm được theo chữ.

#### Scenario: Chưa có tin
- **WHEN** chưa lấy tin lần nào
- **THEN** trang nói rõ điều đó và có nút lấy tin

#### Scenario: Tin cũ
- **WHEN** tin đã lưu quá 90 ngày
- **THEN** app xoá tin đó ở lần chạy sau

### Requirement: Nguồn tự thêm là riêng tư
Danh sách nguồn người dùng tự thêm MUST được coi là PRIVATE và MUST NOT nằm trong nhật ký kỹ thuật.

#### Scenario: Nguồn tự thêm bị lỗi
- **WHEN** lấy tin từ nguồn tự thêm thất bại
- **THEN** lỗi hiện trong Settings, còn Terminal không in địa chỉ nguồn

### Requirement: Giữ nội dung cho AI đọc
App MUST giữ tối đa 6.000 ký tự chữ thường mà nguồn gửi kèm, và MUST NOT tải thêm trang gốc.

#### Scenario: Nguồn gửi toàn văn
- **WHEN** RSS chứa bài dài có HTML
- **THEN** app lưu chữ thường đã cắt, trang Tin mới vẫn hiện đoạn trích ngắn
