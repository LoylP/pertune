# old-data Specification

## Purpose

Giữ đủ từng dòng dữ liệu của bản đọc tin trước đây và cho người dùng xem lại, dùng lại.

## Requirements

### Requirement: Dữ liệu cũ còn đủ
Nâng cấp MUST giữ mọi dòng của bản đọc tin. Settings → Dữ liệu cũ MUST cho xem tin đang theo dõi, tin đã xem, bài toán đã lưu và việc đã giao.

#### Scenario: Nâng cấp từ bản trước
- **WHEN** app mở với CSDL của bản đọc tin
- **THEN** số dòng của mọi bảng cũ không đổi và các mục trên xem được

#### Scenario: Dùng lại tin cũ
- **WHEN** người dùng bấm Thành việc ở một tin đang theo dõi
- **THEN** có một việc mới kèm link bài
