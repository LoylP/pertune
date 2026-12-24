# pipelines Specification

## Purpose

Cho người dùng thấy và điều khiển những việc Pertune tự chạy.

## Requirements

### Requirement: Xem pipeline
Settings MUST liệt kê từng pipeline: làm gì, dùng gì, lần chạy cuối, kết quả, chi phí và lỗi theo nguồn.

#### Scenario: Chạy xong có lỗi một phần
- **WHEN** một pipeline xong nhưng có nguồn lỗi
- **THEN** Settings ghi là xong một phần, nêu nguồn lỗi và lý do dễ hiểu

### Requirement: Bật, tắt, chạy lại
Người dùng MUST bật, tắt và chạy được từng pipeline. Một pipeline MUST NOT chạy hai lần cùng lúc.

#### Scenario: Bấm chạy hai lần
- **WHEN** người dùng bấm chạy khi pipeline đang chạy
- **THEN** app không chạy thêm và cho biết đang chạy

#### Scenario: Pipeline đang tắt
- **WHEN** đến giờ mà pipeline đang tắt
- **THEN** nó không chạy và không mở kết nối nào

### Requirement: Tự chạy khi app mở
Pipeline đang bật MUST tự chạy khi đã đến hạn: tin mỗi 6 giờ, bảng model mỗi 24 giờ. Mở app MUST NOT phải chờ pipeline.

#### Scenario: Mở app sau một ngày
- **WHEN** người dùng mở app sau 24 giờ
- **THEN** trang mở ngay với tin cũ, và hai pipeline chạy phía sau

### Requirement: Chạy trong giới hạn
Mỗi lần chạy MUST bị dừng khi quá thời hạn, và MUST để lại nhật ký không chứa nội dung tin.

#### Scenario: Quá thời hạn
- **WHEN** một lần chạy vượt thời hạn
- **THEN** app dừng lần chạy, ghi lỗi, và vẫn dùng được bình thường

#### Scenario: App tắt giữa chừng
- **WHEN** app dừng khi pipeline đang chạy
- **THEN** lần mở sau ghi lần chạy đó là bị ngắt và chạy lại được
