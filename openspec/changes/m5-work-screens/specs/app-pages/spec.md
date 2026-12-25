# app-pages

## MODIFIED Requirements

### Requirement: Model mạnh theo việc
Settings MUST có trang cho thấy ngay model đứng đầu của từng loại việc, khoảng cách với hạng 1, và model nào dùng được bằng AI đang nối.

#### Scenario: Hãng chưa nối
- **WHEN** model đứng đầu thuộc hãng chưa nối
- **THEN** trang nói rõ và dẫn tới chỗ nối

### Requirement: Biết token đi đâu
Settings MUST có trang Mức dùng AI hiện token theo ngày, theo việc và theo hãng, tách phần chạy trên máy với phần trả tiền. Tên việc của các bản trước MUST vẫn đọc được.

#### Scenario: Vừa dùng Ollama vừa dùng API
- **WHEN** cả hai cùng được dùng trong tháng
- **THEN** mỗi hãng có số token riêng và Ollama không có chi phí

#### Scenario: Việc đã gỡ
- **WHEN** nhật ký có lời gọi của phần viết thẻ
- **THEN** trang vẫn ghi đúng tên việc đó

## REMOVED Requirements

### Requirement: Tin mới để lướt nhanh
**Reason**: Trang Tin mới và Hôm nay cũ gộp thành Bản tin.
**Migration**: Địa chỉ cũ dẫn tới Bản tin. Bật tắt nguồn vẫn ở Settings.

### Requirement: Kho để dùng lại
**Reason**: Tin đáng giữ nay thành việc.
**Migration**: Nội dung Kho xem ở Settings → Dữ liệu cũ.
