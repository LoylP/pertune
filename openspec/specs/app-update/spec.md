# app-update Specification

## Purpose

Cập nhật app và khôi phục dữ liệu mà không làm mất gì: có sao lưu, có mở thử, có đường quay về bản cũ.

## Requirements

### Requirement: Cập nhật quay lui được
Lệnh cập nhật MUST sao lưu trước, thử bản mới trên bản sao dữ liệu, và quay về bản cũ khi có lỗi.

#### Scenario: Bản mới không mở được
- **WHEN** bản mới lỗi khi mở thử
- **THEN** code trở về commit cũ và dữ liệu thật không đổi

#### Scenario: Có file sửa dở
- **WHEN** repo có thay đổi chưa commit, hoặc app đang chạy
- **THEN** lệnh dừng, nói lý do, không đổi gì

### Requirement: Một dữ liệu, một chương trình
App MUST giữ khoá thư mục dữ liệu khi đang chạy, để lệnh cập nhật và khôi phục không chạy cùng lúc.

#### Scenario: Mở app lần thứ hai trên cùng dữ liệu
- **WHEN** app đang chạy và người dùng mở thêm ở cổng khác
- **THEN** lần mở sau dừng và nói Pertune đang mở

### Requirement: Khôi phục dữ liệu
Người dùng MUST khôi phục được một bản sao lưu, và bản hiện tại MUST được sao lưu trước khi thay.

#### Scenario: Chọn nhầm
- **WHEN** người dùng khôi phục nhầm bản
- **THEN** bản trước đó vẫn còn trong danh sách để lấy lại
