# interface-design Specification

## Purpose

Khung giao diện dùng được ở mọi cỡ màn hình, bằng bàn phím, ở nền sáng và tối.

## Requirements

### Requirement: Khung theo cỡ màn hình
Điều hướng MUST nằm bên trái trên màn rộng và ở đáy trên màn hẹp, và MUST cho biết đang ở trang nào. Nút ghi nhanh MUST luôn thấy được.

#### Scenario: Điện thoại
- **WHEN** trang rộng 320 điểm ảnh
- **THEN** mọi trang dùng được, không phải cuộn ngang

### Requirement: Settings chia mục
Settings MUST chia thành AI, Model mạnh, Mức dùng AI, Giờ làm việc, Không gian, Bản tin, Ngôn ngữ, Claude hỏi Pertune, Dữ liệu, và Dữ liệu cũ, mỗi mục một địa chỉ. Địa chỉ cũ MUST vẫn mở đúng mục, hoặc mục thay thế nó.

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

### Requirement: Dùng được bằng bàn phím và cảm ứng
Mọi hành động MUST làm được bằng bàn phím và bằng cảm ứng. Nút chỉ hiện khi rê chuột MUST cũng hiện khi được chọn bằng phím và luôn hiện trên màn cảm ứng. App MUST đạt WCAG 2.2 AA trong kiểm tra tự động ở nền sáng và tối.

#### Scenario: Nút hiện khi rê chuột
- **WHEN** người dùng đi tới một đề xuất bằng phím Tab
- **THEN** các nút Sửa và Bỏ hiện ra

### Requirement: Màu chỉ khi có nghĩa
Màu nhấn, màu gấp và màu lỗi MUST mỗi màu một nghĩa, và MUST NOT là dấu hiệu duy nhất.

#### Scenario: Không phân biệt được màu
- **WHEN** người dùng không thấy khác biệt màu
- **THEN** việc gấp, đề xuất và lỗi vẫn nhận ra được bằng chữ hoặc nét viền
