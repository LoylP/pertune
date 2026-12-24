# session-access Specification

## Purpose

Chỉ cho trình duyệt được mở từ chính Pertune xem và đổi dữ liệu, kể cả khi có chương trình hay người dùng khác trên cùng máy.

## Requirements

### Requirement: API cần phiên hợp lệ
Mọi API trừ trạng thái app và đổi mã mở app MUST từ chối yêu cầu không có token phiên hợp lệ. API mới MUST được bảo vệ mặc định.

#### Scenario: Không có token
- **WHEN** một chương trình trên máy gọi API Settings mà không có token
- **THEN** app từ chối và không trả dữ liệu

#### Scenario: Thêm API mới mà quên bảo vệ
- **WHEN** một API không nằm trong danh sách công khai
- **THEN** API đó vẫn đòi token

### Requirement: Mã mở app dùng một lần
Mỗi lần khởi động MUST tạo mã mở app và token mới, ngẫu nhiên. Mã MUST chỉ đổi được lấy token đúng một lần, và MUST NOT xuất hiện trong yêu cầu tải trang.

#### Scenario: Mở bằng lệnh
- **WHEN** người dùng chạy lệnh mở app
- **THEN** trình duyệt mở và dùng được Settings mà không cần đăng nhập
- **AND** mã không còn trên thanh địa chỉ

#### Scenario: Dùng lại mã
- **WHEN** mã đã dùng được gửi lần nữa
- **THEN** app từ chối

### Requirement: Hết phiên thì nói rõ
Khi trình duyệt không có phiên hợp lệ, trang MUST nói cách mở lại và MUST NOT hiện dữ liệu cũ.

#### Scenario: Mở bằng trình duyệt khác
- **WHEN** người dùng tự gõ địa chỉ app trong một trình duyệt chưa có phiên
- **THEN** trang hướng dẫn mở lại bằng lệnh mở app
