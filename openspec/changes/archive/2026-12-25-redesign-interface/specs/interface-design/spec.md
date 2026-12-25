# interface-design

## ADDED Requirements

### Requirement: Khung theo cỡ màn hình
Điều hướng MUST nằm bên trái trên màn rộng và ở đáy trên màn hẹp, và MUST cho biết đang ở trang nào.

#### Scenario: Điện thoại
- **WHEN** trang rộng 360 điểm ảnh
- **THEN** mọi trang dùng được, không phải cuộn ngang

### Requirement: Màu theo nhu cầu
Mỗi loại nhu cầu MUST có một màu cố định và luôn kèm tên. Chữ MUST đạt tương phản 4,5:1 ở nền sáng và nền tối.

#### Scenario: Không phân biệt được màu
- **WHEN** người dùng không thấy khác biệt màu
- **THEN** tên nhu cầu trên thẻ vẫn cho biết loại

### Requirement: Thẻ có thứ bậc
Thẻ đầu MUST nổi bật hơn các thẻ còn lại, và cuối danh sách MUST nói là đã hết.

#### Scenario: Có 5 thẻ
- **WHEN** Hôm nay có 5 thẻ
- **THEN** thẻ có điểm cao nhất là khối lớn, bốn thẻ sau nhỏ hơn

### Requirement: Settings chia mục
Settings MUST chia thành các mục mở riêng, mỗi mục có địa chỉ riêng.

#### Scenario: Tải lại trang
- **WHEN** người dùng tải lại khi đang ở một mục
- **THEN** app mở lại đúng mục đó

### Requirement: Không tải gì từ mạng để hiển thị
Phông, biểu tượng và hình MUST nằm trong app.

#### Scenario: Mở app khi không có mạng
- **WHEN** máy không có Internet
- **THEN** giao diện hiện đủ phông và biểu tượng
