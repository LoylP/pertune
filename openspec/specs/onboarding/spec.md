# onboarding Specification

## Purpose

Hỏi ngắn để biết người dùng cần gì, cho họ thấy, sửa và xoá điều app hiểu, và giữ những điều đó trên máy.

## Requirements

### Requirement: Người dùng thấy và sửa được điều app hiểu
Settings → Bản tin MUST cho xem, sửa và xoá nhu cầu, từ cần để ý và mục tiêu dùng để chọn tin.

#### Scenario: Sửa sau này
- **WHEN** người dùng đổi nhu cầu trong Settings
- **THEN** tin từ ngày hôm sau theo lựa chọn mới

#### Scenario: Xoá
- **WHEN** người dùng xoá hồ sơ
- **THEN** hồ sơ và mọi hành động đã ghi trên tin không còn trong CSDL, việc và ghi chú không đổi

### Requirement: Hồ sơ là riêng tư
Hồ sơ MUST là PRIVATE, MUST NOT tới hãng AI, `public.db` hoặc nhật ký.

#### Scenario: Dùng hết mọi chức năng
- **WHEN** hồ sơ chứa một chuỗi riêng và mọi pipeline đã chạy với AI bật
- **THEN** chuỗi đó không có trong nội dung gửi đi, `public.db` hay phần in ra Terminal
