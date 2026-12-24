# public-export Specification

## Purpose

Tách riêng phần công khai ra một file, để chương trình khác không bao giờ chạm tới dữ liệu riêng tư.

## Requirements

### Requirement: Chỉ xuất dữ liệu công khai được nêu tên
App MUST tạo `public.db` riêng chỉ gồm các cột được cho phép của bản ghi có nhãn đúng bằng PUBLIC. File MUST NOT chứa dữ liệu TOPIC, PRIVATE hoặc thiếu nhãn, kể cả ở phần trống của file.

#### Scenario: CSDL chính có đủ loại nhãn
- **WHEN** CSDL chính có bản ghi PUBLIC, TOPIC, PRIVATE và nhãn lạ, mỗi loại mang một chuỗi riêng
- **THEN** toàn bộ nội dung thô của `public.db` chỉ chứa chuỗi của bản ghi PUBLIC

#### Scenario: Cài đặt và lịch sử
- **WHEN** `public.db` được tạo
- **THEN** nó không có cài đặt, mức dùng AI, lần chạy, nguồn nào đang bật hay thời điểm app đọc tin

### Requirement: Không xuất thứ để lộ sở thích
Tin chỉ có ở nguồn người dùng tự thêm, và tin lấy khi nguồn dùng từ khoá của người dùng, MUST NOT được xuất. Tên nguồn tự thêm MUST NOT xuất hiện, kể cả khi tin đó cũng có ở nguồn có sẵn.

#### Scenario: Tin có ở cả hai loại nguồn
- **WHEN** một tin có ở nguồn có sẵn và nguồn tự thêm
- **THEN** tin được xuất chỉ với tên nguồn có sẵn

#### Scenario: Nguồn có từ khoá riêng
- **WHEN** người dùng đổi từ khoá của một nguồn có sẵn rồi lấy tin
- **THEN** tin mới chỉ có từ nguồn đó không được xuất

### Requirement: Người dùng bật mới xuất
Việc xuất MUST tắt mặc định. Tắt đi MUST xoá `public.db`.

#### Scenario: Tắt chia sẻ
- **WHEN** người dùng tắt công tắc
- **THEN** `public.db` không còn, và Claude nhận thông báo là Pertune đang tắt chia sẻ

#### Scenario: Vừa nâng cấp từ bản chưa có chia sẻ
- **WHEN** app mở lại mà chưa tin nào được đánh dấu chia sẻ
- **THEN** app lấy tin lại ngay, không chờ tới lịch

### Requirement: File luôn đọc được
App MUST thay `public.db` trong một bước, với quyền chỉ chủ máy đọc được.

#### Scenario: Claude hỏi đúng lúc đang xuất
- **WHEN** Claude hỏi trong khi app đang tạo file mới
- **THEN** Claude nhận trọn dữ liệu cũ hoặc trọn dữ liệu mới
