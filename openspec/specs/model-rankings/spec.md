# model-rankings Specification

## Purpose

Cho biết model nào mạnh ở từng loại việc, luôn kèm nguồn và ngày.

## Requirements

### Requirement: Bảng model theo loại việc
App MUST hiện các model đứng đầu cho từng loại việc, giữ nguyên tên và điểm của nguồn, không cần AI.

#### Scenario: Xem một loại việc
- **WHEN** người dùng mở trang Model mạnh và chọn lập trình web
- **THEN** trang hiện 10 model đứng đầu của bảng đó

### Requirement: Luôn kèm nguồn và ngày
Mỗi bảng MUST ghi tên nguồn, link, giấy phép và ngày nguồn công bố. Nguồn không ghi ngày thì bảng MUST nói rõ điều đó và ghi ngày tải.

#### Scenario: Bảng đã cũ
- **WHEN** ngày công bố cách hôm nay hơn 30 ngày
- **THEN** bảng ghi rõ là có thể đã cũ

### Requirement: Lỗi không làm mất bảng cũ
Tải lỗi hoặc dữ liệu sai dạng MUST NOT xoá hay thay bảng đang có.

#### Scenario: Nguồn đổi định dạng
- **WHEN** một bảng trả về dữ liệu không đọc được
- **THEN** bảng cũ còn nguyên, các bảng khác vẫn cập nhật, và lỗi hiện ở pipeline
