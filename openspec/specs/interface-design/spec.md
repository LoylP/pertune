# interface-design Specification

## Purpose

Khung giao diện dùng được ở mọi cỡ màn hình, bằng bàn phím, ở nền sáng và tối.

## Requirements

### Requirement: Khung theo cỡ màn hình
Điều hướng MUST nằm bên trái trên màn rộng và ở đáy trên màn hẹp, và MUST cho biết đang ở trang nào.

#### Scenario: Điện thoại
- **WHEN** trang rộng 360 điểm ảnh
- **THEN** mọi trang dùng được, không phải cuộn ngang

### Requirement: Settings chia mục
Settings MUST chia thành AI, Dùng trong khung chat AI, Ngôn ngữ, Sở thích, Nguồn tin, Claude hỏi Pertune, và Dữ liệu, mỗi mục một địa chỉ. Địa chỉ cũ MUST vẫn mở đúng mục.

#### Scenario: Mở thẳng một mục
- **WHEN** người dùng mở địa chỉ của mục AI
- **THEN** mục đó hiện ra và được đánh dấu trong danh sách

#### Scenario: Tải lại trang
- **WHEN** người dùng tải lại khi đang ở một mục
- **THEN** app mở lại đúng mục đó

### Requirement: Không tải gì từ mạng để hiển thị
Phông, biểu tượng và hình MUST nằm trong app.

#### Scenario: Mở app khi không có mạng
- **WHEN** máy không có Internet
- **THEN** giao diện hiện đủ phông và biểu tượng

### Requirement: Màu theo loại tin
Mỗi loại tin MUST có một màu cố định và luôn kèm tên. Chữ MUST đạt tương phản 4,5:1 ở nền sáng và nền tối.

#### Scenario: Không phân biệt được màu
- **WHEN** người dùng không thấy khác biệt màu
- **THEN** tên loại tin trên box vẫn cho biết loại

### Requirement: Hai cỡ box
Trên màn rộng từ 1200 điểm ảnh, Hôm nay MUST xếp 5 box lớn thành một hàng và 20 box nhỏ thành hai hàng.

#### Scenario: Màn hẹp
- **WHEN** trang rộng 360 điểm ảnh
- **THEN** box lớn xếp một cột, box nhỏ hai cột và trang không cuộn ngang
