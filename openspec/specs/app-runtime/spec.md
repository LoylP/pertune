# app-runtime Specification

## Purpose

Cho người dùng mở Pertune trên máy của họ bằng một lệnh, và giữ cho app chỉ phục vụ chính máy đó.

## Requirements

### Requirement: Mở app bằng một lệnh
Hệ thống MUST cài phần còn thiếu, build giao diện, khởi động và mở trình duyệt chỉ với một lệnh.

#### Scenario: Lần đầu sau khi clone
- **WHEN** người dùng chạy lệnh mở app trên bản clone mới, máy đã có các công cụ nêu trong README
- **THEN** trình duyệt mở trang Pertune mà không cần thêm lệnh nào

#### Scenario: Cổng đang bận
- **WHEN** cổng của Pertune đã có chương trình khác dùng
- **THEN** lệnh dừng với mã lỗi khác 0
- **AND** thông báo nêu số cổng và cách xử lý, không in stack trace

#### Scenario: Dừng app
- **WHEN** người dùng bấm Ctrl+C
- **THEN** app dừng và cổng được trả lại

### Requirement: Trang trạng thái trung thực
Trang đầu MUST hiện app có đang chạy không, phiên bản, và nói rõ phần nào đã dùng được, phần nào chưa có. Trang MUST dùng được bằng bàn phím và hiển thị đúng dấu tiếng Việt.

#### Scenario: Backend đang chạy
- **WHEN** người dùng mở trang đầu
- **THEN** trang hiện trạng thái đang chạy và phiên bản lấy từ backend

#### Scenario: Backend không trả lời
- **WHEN** trang không lấy được trạng thái
- **THEN** trang báo mất kết nối và cách mở lại app, không hiện trạng thái đang chạy

#### Scenario: Mới có Settings
- **WHEN** app chưa có thu thập tin và thẻ
- **THEN** trang đầu nói rõ điều đó và có đường tới Settings

### Requirement: Chỉ phục vụ máy này
App MUST chỉ nghe ở 127.0.0.1 và MUST từ chối yêu cầu có Host hoặc Origin không phải của app.

#### Scenario: Host lạ
- **WHEN** một yêu cầu có Host không phải 127.0.0.1 hoặc localhost kèm đúng cổng
- **THEN** app từ chối và không trả dữ liệu

#### Scenario: Origin lạ
- **WHEN** một yêu cầu có Origin là trang web khác
- **THEN** app từ chối và không trả dữ liệu

#### Scenario: Máy khác trong mạng
- **WHEN** một máy khác kết nối tới địa chỉ mạng của máy đang chạy app
- **THEN** kết nối không được chấp nhận

### Requirement: Trang không tải gì từ bên ngoài
Mọi trang MUST có CSP chỉ cho phép tài nguyên của chính app. Giao diện MUST NOT tải phông chữ, ảnh hoặc script từ máy khác.

#### Scenario: Mở trang khi theo dõi mạng
- **WHEN** trang đầu được mở trong trình duyệt
- **THEN** mọi yêu cầu mạng đều tới chính app
- **AND** trình duyệt không báo vi phạm CSP

### Requirement: Trang đầu dẫn tới phần đã có
Trang đầu MUST cho biết lần lấy tin gần nhất và có đường tới Tin mới, Model mạnh và Settings, đồng thời nói rõ thẻ chưa có.

#### Scenario: Đã lấy tin
- **WHEN** app đã lấy tin ít nhất một lần
- **THEN** trang đầu hiện giờ lấy gần nhất và số tin mới, kèm đường tới Tin mới
