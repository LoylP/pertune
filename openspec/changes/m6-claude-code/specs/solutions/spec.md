# solutions

## Purpose

Gợi ý hướng giải quyết cho một việc và tìm nguồn khi người dùng đồng ý.

## ADDED Requirements

### Requirement: Tối đa ba hướng
Với một việc, app MUST đưa tối đa 3 hướng bằng một lời gọi. Mỗi hướng MUST có bước đầu tiên làm được ngay, điều cần cẩn thận, và ghi rõ là theo hiểu biết của Claude.

#### Scenario: Thiếu thông tin
- **WHEN** việc quá ngắn để gợi ý
- **THEN** app hỏi tối đa 2 câu thay vì đưa hướng chung chung

### Requirement: Tìm nguồn khi người dùng duyệt
App MUST hiện câu tìm và nơi nhận, cho sửa, và chỉ tìm khi người dùng bấm. Câu tìm MUST được bỏ tên người, không gian và dự án mà app biết. Tìm nguồn MUST NOT gọi AI.

#### Scenario: Câu tìm có tên người
- **WHEN** câu tìm Claude đề nghị có tên một người trong việc
- **THEN** tên đó đã được bỏ trước khi hiện ra cho người dùng duyệt

#### Scenario: Không có nguồn
- **WHEN** ba nơi không trả kết quả nào
- **THEN** app nói chưa tìm được nguồn

### Requirement: Không gán nguồn cho lời Claude
Link tìm được MUST hiện riêng là chưa đọc, kèm nơi và ngày. App MUST NOT nói một hướng dựa trên link đó.

#### Scenario: Bài không ghi ngày
- **WHEN** một kết quả không có ngày
- **THEN** app ghi là không rõ ngày
