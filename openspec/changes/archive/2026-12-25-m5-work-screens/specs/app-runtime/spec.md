# app-runtime

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Mất kết nối không làm mất chữ
Khi mất kết nối với chương trình nền, trang MUST giữ nguyên nội dung đang gõ, báo rõ, và tự nối lại.

#### Scenario: Mất kết nối vài giây
- **WHEN** kết nối mất rồi có lại
- **THEN** trang đang mở, chữ đang gõ và vị trí con trỏ còn nguyên
