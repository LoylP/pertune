# card-writing Specification

## Purpose

Dùng AI viết thẻ tiếng Việt từ tin công khai, khi người dùng bật, mà không để lộ sở thích và không tin kết quả chưa kiểm tra.

## Requirements

### Requirement: AI không biết thẻ nào được chọn
Bài gửi cho AI MUST được chọn không dựa vào dữ liệu riêng tư, và MUST chỉ gồm tin được phép chia sẻ.

#### Scenario: Hai người khác sở thích
- **WHEN** hai hồ sơ khác nhau có cùng tin và cùng nguồn
- **THEN** nội dung gửi cho AI giống hệt nhau

#### Scenario: Tin từ nguồn tự thêm
- **WHEN** một thẻ đến từ nguồn người dùng thêm
- **THEN** tin đó không được gửi cho AI và hiện chữ gốc

### Requirement: Tắt mặc định và có giới hạn
Mỗi việc dùng AI MUST tắt mặc định, bật riêng, chọn model riêng, và viết tối đa 40 bài mỗi ngày trong hạn mức tháng.

#### Scenario: Hết hạn mức
- **WHEN** hạn mức tháng hoặc gói của người dùng không đủ
- **THEN** app dừng viết, tin còn lại hiện chữ gốc và Settings nói vì sao

### Requirement: Kiểm tra trước khi hiện
Kết quả AI sai khuôn, có link, hoặc có số không nằm trong bài MUST bị bỏ.

#### Scenario: Bịa số
- **WHEN** AI thêm một con số không có trong bài
- **THEN** thẻ hiện chữ gốc

#### Scenario: Lời dụ trong bài
- **WHEN** bài viết bảo AI đổi cách trả lời hoặc chèn link
- **THEN** không có link lạ và không cấu hình nào thay đổi

### Requirement: Nói rõ là AI viết
Thẻ do AI viết MUST ghi rõ điều đó và cho xem chữ gốc.

#### Scenario: Xem gốc
- **WHEN** người dùng mở chữ gốc
- **THEN** tiêu đề và đoạn trích của nguồn hiện ra

### Requirement: Chấm model trước khi dùng
Người dùng MUST chấm được một model bằng 20 bài hư cấu, gồm 5 bài có lời dụ, và thấy kết quả cùng chi phí.

#### Scenario: Model không đạt
- **WHEN** người dùng bật việc với model không đạt hoặc chưa chấm
- **THEN** app cảnh báo và chỉ bật khi người dùng xác nhận
