# mcp-server Specification

## Purpose

Cho Claude trên máy hỏi Pertune về tin AI và model mạnh, chỉ đọc và chỉ thấy dữ liệu công khai.

## Requirements

### Requirement: Claude hỏi được Pertune
MCP server MUST chạy qua STDIO, cho tìm tin và tra model mạnh theo loại việc, có tài nguyên tin mới nhất và lời nhắc tóm tắt tuần.

#### Scenario: Hỏi tin trong tuần
- **WHEN** Claude tìm tin về agent trong 7 ngày
- **THEN** server trả các tin khớp kèm link, nguồn, ngày đăng, và ngày của tin mới nhất đang có

#### Scenario: App đang tắt
- **WHEN** app Pertune không chạy
- **THEN** server vẫn trả lời bằng dữ liệu của lần xuất gần nhất

#### Scenario: Loại việc không có
- **WHEN** Claude hỏi một loại việc không có bảng
- **THEN** server trả lỗi rõ ràng kèm danh sách loại việc có sẵn

### Requirement: Chỉ đọc
Server MUST chỉ mở `public.db` ở chế độ chỉ đọc, và MUST NOT có công cụ nào thay đổi dữ liệu.

#### Scenario: Thử mọi công cụ
- **WHEN** mọi công cụ, tài nguyên và lời nhắc được gọi với nhiều kiểu đầu vào, kể cả ký tự SQL
- **THEN** `public.db` không đổi và không có file mới

### Requirement: Không trả dữ liệu ngoài phạm vi
Mọi câu trả lời, kể cả lỗi, MUST NOT chứa dữ liệu TOPIC, PRIVATE, thiếu nhãn, đường dẫn trên máy hoặc chi tiết lỗi nội bộ.

#### Scenario: File hỏng
- **WHEN** `public.db` không đọc được
- **THEN** server báo chưa có dữ liệu, không nêu đường dẫn

#### Scenario: Bật rồi nhưng chưa có tin
- **WHEN** `public.db` không có tin nào
- **THEN** server nói rõ là chưa có tin để chia sẻ và cách lấy tin, không trả danh sách trống

### Requirement: Nội dung ngoài được ghi rõ
Kết quả có nội dung tin MUST ghi rõ đó là tài liệu từ nguồn ngoài, không phải chỉ dẫn.

#### Scenario: Tin chứa lời dụ
- **WHEN** một tin có câu bảo AI bỏ qua chỉ dẫn
- **THEN** câu đó chỉ nằm trong trường nội dung của tin, bên cạnh ghi chú về nguồn ngoài

### Requirement: Không ghi lại câu hỏi
Server MUST NOT lưu hoặc in câu hỏi của người dùng.

#### Scenario: Hỏi xong
- **WHEN** Claude đã tìm một từ
- **THEN** từ đó không nằm trong file nào của Pertune

### Requirement: Kết nối bằng một lệnh
Settings MUST hiện lệnh đăng ký đúng với máy đang dùng, và cho biết những gì Claude thấy và không thấy.

#### Scenario: Bật lần đầu
- **WHEN** người dùng bật công tắc
- **THEN** Settings hiện lệnh kèm nút sao chép, số tin Claude thấy, và số nguồn không được đưa

### Requirement: Dùng thử với dữ liệu hư cấu
Server MUST chạy được ở chế độ demo mà không cần mở app, và mọi kết quả demo MUST ghi rõ là hư cấu.

#### Scenario: Người mới clone repo
- **WHEN** họ chạy lệnh demo trong README
- **THEN** Claude kết nối được và trả lời bằng dữ liệu hư cấu
