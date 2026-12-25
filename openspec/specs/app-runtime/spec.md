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
App MUST cho biết có đang chạy không và phiên bản, nói rõ phần nào dùng được, phần nào chưa. Trang MUST dùng được bằng bàn phím và hiển thị đúng dấu tiếng Việt.

#### Scenario: Backend đang chạy
- **WHEN** người dùng mở Settings
- **THEN** trang hiện phiên bản lấy từ backend

#### Scenario: Backend không trả lời
- **WHEN** trang không lấy được trạng thái
- **THEN** trang báo mất kết nối và cách mở lại app, không hiện trạng thái đang chạy

#### Scenario: Mới có Settings
- **WHEN** app chưa lấy tin lần nào hoặc người dùng chưa làm quen
- **THEN** Hôm nay nói rõ điều đó và có đường tới bước cần làm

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
Trang đầu MUST là Hôm nay, và mọi trang MUST có đường tới Việc, Lịch, Ghi chú, Bản tin và Settings. Địa chỉ của trang cũ MUST dẫn tới trang mới tương ứng.

#### Scenario: Mở app lần đầu
- **WHEN** app mở với dữ liệu trống
- **THEN** Hôm nay hiện ngay, không bắt trả lời câu hỏi nào

#### Scenario: Đã lấy tin
- **WHEN** app đã lấy tin ít nhất một lần và người dùng mở Bản tin
- **THEN** Bản tin hiện giờ lấy tin gần nhất, và trang đầu vẫn là Hôm nay

#### Scenario: Địa chỉ cũ
- **WHEN** người dùng mở địa chỉ của trang Tin mới
- **THEN** app mở Bản tin

### Requirement: Mất kết nối không làm mất chữ
Khi mất kết nối với chương trình nền, trang MUST giữ nguyên nội dung đang gõ, báo rõ, và tự nối lại.

#### Scenario: Mất kết nối vài giây
- **WHEN** kết nối mất rồi có lại
- **THEN** trang đang mở, chữ đang gõ và vị trí con trỏ còn nguyên
