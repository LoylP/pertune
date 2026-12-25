# app-pages Specification

## Purpose

Những trang ngoài Hôm nay: người dùng tìm thấy gì ở đó và làm được gì.

## Requirements

### Requirement: Tin mới để lướt nhanh
Tin mới MUST hiện ảnh, loại tin và tiêu đề, lọc theo nguồn và loại, và mở chi tiết ngay trong app.

#### Scenario: Lọc một nguồn
- **WHEN** người dùng chọn một nguồn và một loại
- **THEN** chỉ tin khớp cả hai còn hiện

### Requirement: Model mạnh theo việc
Trang MUST cho thấy ngay model đứng đầu của từng loại việc, khoảng cách với hạng 1, và model nào dùng được bằng AI đang nối.

#### Scenario: Hãng chưa nối
- **WHEN** model đứng đầu thuộc hãng chưa nối
- **THEN** trang nói rõ và dẫn tới chỗ nối

### Requirement: Kho để dùng lại
Kho MUST giữ tin theo dõi, bài toán đã lưu, tin đã xem và việc đã giao, mỗi loại một mục.

#### Scenario: Mở lại bài toán
- **WHEN** người dùng mở một bài toán đã lưu
- **THEN** app hiện bản mới nhất của bài toán đó

### Requirement: Biết token đi đâu
Mức dùng AI MUST hiện token theo ngày, theo việc và theo hãng, tách phần chạy trên máy với phần trả tiền.

#### Scenario: Vừa dùng Ollama vừa dùng API
- **WHEN** cả hai cùng được dùng trong tháng
- **THEN** mỗi hãng có số token riêng và Ollama không có chi phí
