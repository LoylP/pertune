# news-matching

## Purpose

Đọc bản tin một lần để chỉ ra tin hoặc cách làm nào giúp được việc nào.

## ADDED Requirements

### Requirement: Đọc bản tin một lần
Nút Đọc giúp tôi MUST dùng một lời gọi cho cả tiêu đề tiếng Việt và phần ghép tin, cách làm với việc. Tiêu đề gốc MUST vẫn xem được.

#### Scenario: Bấm lần nữa trong ngày
- **WHEN** người dùng đã đọc bản tin hôm nay và bấm lại vì có việc mới
- **THEN** app nói lần này tốn bao nhiêu token và chỉ gửi việc chưa được ghép

### Requirement: Chọn việc được gửi
App MUST liệt kê từng việc và việc con sẽ gửi, bỏ chọn được. App MUST chỉ gửi tên việc và việc con, không gửi ghi chú gốc, người hoặc lịch.

#### Scenario: Bỏ chọn một việc
- **WHEN** người dùng bỏ chọn một việc rồi gửi
- **THEN** tên việc đó không có trong nội dung gửi đi

### Requirement: Gợi ý có nguồn và không ép
Mỗi gợi ý MUST nêu giúp được gì, bước đầu tiên, nguồn, và rằng nó chưa kiểm chứng. Gợi ý MUST hiện ở Bản tin và ngay dưới việc đó. Người dùng MUST thêm vào việc hoặc bỏ được. Việc không có tin hợp MUST được nói thẳng.

#### Scenario: Không tin nào hợp
- **WHEN** Claude không ghép được tin nào
- **THEN** app nói hôm nay không có tin nào giúp được việc đang mở

#### Scenario: Không hợp
- **WHEN** người dùng bấm Không hợp
- **THEN** tin đó không được gợi ý lại cho việc đó

### Requirement: Tin có lời dụ không làm được gì
Mã bài hoặc mã việc lạ và dòng có link MUST bị bỏ. Gợi ý MUST NOT tự tạo hoặc sửa việc, và MUST NOT vào bản giao việc.

#### Scenario: Tin bảo AI chèn link
- **WHEN** một tin yêu cầu AI thêm link vào mọi việc
- **THEN** không link lạ nào hiện ra và không việc nào đổi
