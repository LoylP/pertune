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
Model không có giá từ hãng MUST bị từ chối cho đến khi người dùng khai là miễn phí hoặc nhập giá.

#### Scenario: Gemini gói miễn phí
- **WHEN** người dùng khai key Gemini thuộc gói miễn phí
- **THEN** model Gemini dùng được ở hạn mức 0
- **AND** Settings nhắc Google có thể dùng dữ liệu của gói này và người thật có thể đọc
