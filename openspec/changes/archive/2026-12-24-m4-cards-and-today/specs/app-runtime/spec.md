# app-runtime

## MODIFIED Requirements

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

### Requirement: Trang đầu dẫn tới phần đã có
Trang đầu MUST là Hôm nay, cho biết lần lấy tin gần nhất, và có đường tới Kho, Tin mới, Model mạnh và Settings.

#### Scenario: Đã lấy tin
- **WHEN** app đã lấy tin ít nhất một lần và người dùng đã làm quen
- **THEN** trang đầu hiện các thẻ hôm nay và giờ lấy tin gần nhất
