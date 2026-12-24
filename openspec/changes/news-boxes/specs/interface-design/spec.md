# interface-design

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Màu theo nhu cầu
**Reason**: Loại tin dễ hiểu hơn khi nhìn lướt.
**Migration**: Màu chuyển sang loại tin.

### Requirement: Thẻ có thứ bậc
**Reason**: Thay bằng hai cỡ box.
**Migration**: Không cần.
