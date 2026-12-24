# spending-limit Specification

## Purpose

Bảo đảm Pertune không tiêu quá số tiền người dùng đã cho phép trong tháng.

## Requirements

### Requirement: Hạn mức mặc định là 0
Hạn mức tháng MUST bắt đầu ở 0 USD và chỉ người dùng đổi được. Ở mức 0, chỉ model miễn phí hoặc trên máy MUST dùng được.

#### Scenario: Model tính tiền khi hạn mức là 0
- **WHEN** người dùng thử một model có giá mà chưa đặt hạn mức
- **THEN** cổng từ chối trước khi kết nối và chỉ chỗ đặt hạn mức

### Requirement: Giữ chỗ tiền trước khi gọi
Cổng MUST tính chi phí tối đa của yêu cầu và giữ chỗ trước khi kết nối. Tổng đã tiêu và đang giữ MUST NOT vượt hạn mức, kể cả khi nhiều lời gọi chạy cùng lúc.

#### Scenario: Hai lời gọi cùng lúc
- **WHEN** hai lời gọi cùng chạy mà hạn mức chỉ đủ cho một
- **THEN** đúng một lời gọi được gửi

#### Scenario: Mất kết nối sau khi đã gửi
- **WHEN** không biết hãng đã tính tiền hay chưa
- **THEN** cổng tính như đã tiêu mức tối đa

### Requirement: Ghi chi phí thật
Sau mỗi lời gọi, app MUST ghi chi phí do hãng báo. Hãng không báo thì tính từ số token và giá, và MUST ghi là ước tính.

#### Scenario: Sang tháng mới
- **WHEN** sang tháng mới theo giờ của máy
- **THEN** số đã tiêu của tháng bắt đầu lại từ 0, lịch sử vẫn còn

### Requirement: Không rõ giá thì không dùng
Giá MUST được lấy theo thứ tự: hãng công bố qua API, người dùng khai, rồi nguồn giá tham khảo công khai. Không có giá từ cả ba thì model MUST bị từ chối. Giá 0 từ nguồn tham khảo MUST NOT được coi là miễn phí.

#### Scenario: Gemini gói miễn phí
- **WHEN** người dùng khai key Gemini thuộc gói miễn phí
- **THEN** model Gemini dùng được ở hạn mức 0
- **AND** Settings nhắc Google có thể dùng dữ liệu của gói này và người thật có thể đọc

#### Scenario: Dùng giá tham khảo
- **WHEN** hãng không công bố giá nhưng nguồn tham khảo có đúng model đó
- **THEN** model dùng được trong hạn mức, giá ghi rõ là tham khảo và chi phí ghi là ước tính

#### Scenario: Nguồn tham khảo ghi giá 0
- **WHEN** nguồn tham khảo ghi một model có giá 0
- **THEN** model vẫn bị coi là chưa rõ giá cho đến khi người dùng khai

### Requirement: Nguồn giá không đổi được cấu hình
Dữ liệu từ nguồn giá tham khảo MUST chỉ ảnh hưởng giá hiển thị, giá tính hạn mức và việc nhận biết model tạo chữ. Yêu cầu tải MUST NOT chứa key hoặc thông tin về hãng và model đang dùng.

#### Scenario: Nguồn giá chứa địa chỉ lạ
- **WHEN** dữ liệu tải về ghi một địa chỉ khác cho một hãng
- **THEN** app bỏ qua và vẫn gọi địa chỉ trong danh mục

#### Scenario: Không tải được giá
- **WHEN** nguồn giá không trả lời
- **THEN** app dùng bản đã lưu kèm ngày, hoặc coi là chưa rõ giá nếu chưa có bản nào
