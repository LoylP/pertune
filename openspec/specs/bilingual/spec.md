# bilingual Specification

## Purpose

Giao diện có tiếng Việt và tiếng Anh, nội dung thiếu một thứ tiếng thì hiện thứ tiếng còn lại.

## Requirements

### Requirement: Đọc hai ngôn ngữ
Tin và lĩnh vực MUST hiện được ngôn ngữ chính, ngôn ngữ thứ hai, hoặc cả hai. Mặc định là Việt và Anh cùng lúc, ngôn ngữ thứ hai nhỏ và nhạt hơn.

#### Scenario: Đổi cách xem
- **WHEN** người dùng bấm EN
- **THEN** nội dung, nút và menu chuyển sang tiếng Anh ngay

#### Scenario: Thiếu một ngôn ngữ
- **WHEN** bản ngôn ngữ thứ hai không có hoặc bị bỏ khi kiểm tra
- **THEN** app hiện bản còn lại và không để ô trống

### Requirement: Chọn cặp ngôn ngữ
Settings MUST cho chọn ngôn ngữ chính và ngôn ngữ thứ hai, gồm cả không dùng ngôn ngữ thứ hai.

#### Scenario: Chọn Việt và Nhật
- **WHEN** người dùng chọn tiếng Nhật làm ngôn ngữ thứ hai
- **THEN** tin viết sau đó có tiếng Việt và tiếng Nhật

### Requirement: Giao diện đủ hai thứ tiếng
Mọi chữ của app MUST có tiếng Việt và tiếng Anh.

#### Scenario: Thiếu bản dịch
- **WHEN** một chữ mới chỉ có một thứ tiếng
- **THEN** kiểm tra chung thất bại
