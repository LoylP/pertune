# local-data Specification

## Purpose

Giữ dữ liệu của người dùng trên máy họ, ngoài repo, chỉ mình họ đọc được, và không mất khi cập nhật app.

## Requirements

### Requirement: Dữ liệu nằm ngoài repo và chỉ chủ máy đọc được
App MUST lưu dữ liệu trong thư mục dữ liệu riêng của hệ điều hành, thư mục quyền 0700, mọi file quyền 0600.

#### Scenario: Chạy lần đầu
- **WHEN** app chạy lần đầu
- **THEN** thư mục và CSDL được tạo với đúng quyền, repo không có file mới

#### Scenario: Quyền bị nới
- **WHEN** thư mục hoặc file đang cho người khác đọc
- **THEN** app siết lại quyền trước khi dùng

### Requirement: Sao lưu trước khi đổi cấu trúc
App MUST sao lưu CSDL trước khi nâng cấp cấu trúc. Nâng cấp lỗi MUST giữ nguyên dữ liệu cũ.

#### Scenario: Nâng cấp lỗi giữa chừng
- **WHEN** một bước nâng cấp thất bại
- **THEN** CSDL còn nguyên như trước, app dừng và nêu chỗ có bản sao lưu

#### Scenario: CSDL mới hơn app
- **WHEN** CSDL do bản app mới hơn tạo ra
- **THEN** app dừng với thông báo rõ ràng và không sửa CSDL

### Requirement: Nhắc bật mã hoá ổ đĩa
Settings MUST cho biết ổ đĩa đã mã hoá, chưa mã hoá, hoặc app không kiểm tra được.

#### Scenario: Chưa bật FileVault
- **WHEN** máy macOS chưa bật FileVault
- **THEN** Settings nhắc bật và nói vì sao

#### Scenario: Không kiểm tra được
- **WHEN** hệ điều hành không cho biết trạng thái
- **THEN** Settings nói không kiểm tra được, không nói là an toàn
