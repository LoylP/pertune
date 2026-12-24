# onboarding Specification

## Purpose

Hỏi ngắn để biết người dùng cần gì, cho họ thấy, sửa và xoá điều app hiểu, và giữ những điều đó trên máy.

## Requirements

### Requirement: Làm quen ngắn và bỏ qua được
App MUST hỏi nhu cầu, vai trò, mục tiêu, công cụ và lựa chọn giữa các cặp tin thật. Mọi bước trừ nhu cầu MUST bỏ qua được.

#### Scenario: Bỏ qua phần chữ
- **WHEN** người dùng chỉ chọn nhu cầu
- **THEN** Hôm nay vẫn có thẻ

#### Scenario: Chưa có tin
- **WHEN** chưa lấy tin lần nào
- **THEN** app lấy tin trước khi đưa ra các cặp, và cho bỏ qua bước này

### Requirement: Người dùng thấy và sửa được điều app hiểu
App MUST tóm tắt điều nó hiểu bằng câu rõ ràng, và MUST cho sửa hoặc xoá hồ sơ trong Settings.

#### Scenario: Sửa sau này
- **WHEN** người dùng đổi nhu cầu trong Settings
- **THEN** thẻ từ ngày hôm sau theo lựa chọn mới

#### Scenario: Xoá
- **WHEN** người dùng xoá hồ sơ
- **THEN** hồ sơ và mọi hành động đã ghi không còn trong CSDL

### Requirement: Hồ sơ là riêng tư
Hồ sơ MUST là PRIVATE, MUST NOT tới hãng AI, `public.db` hoặc nhật ký.

#### Scenario: Dùng hết mọi chức năng
- **WHEN** hồ sơ chứa một chuỗi riêng và mọi pipeline đã chạy với AI bật
- **THEN** chuỗi đó không có trong nội dung gửi đi, `public.db` hay phần in ra Terminal
