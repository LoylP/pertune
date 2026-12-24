# task-brief Specification

## Purpose

Biến một thẻ thành bản giao việc do người dùng viết và tự sao chép, không để chữ của bài báo ra lệnh cho agent.

## Requirements

### Requirement: Chỉ gồm link và lời người dùng
Bản giao việc MUST NOT chứa tiêu đề, đoạn trích hoặc chữ do AI viết từ bài.

#### Scenario: Bài có lời dụ
- **WHEN** tiêu đề bài chứa câu ra lệnh cho AI
- **THEN** bản giao việc không có câu đó

### Requirement: Người dùng xem rồi mới sao chép
App MUST hiện toàn bộ nội dung, nhắc rằng nó sẽ tới Claude, và MUST NOT tự gửi đi.

#### Scenario: Sao chép
- **WHEN** người dùng bấm Sao chép
- **THEN** khay nhớ tạm có đúng nội dung đang hiện và app không gửi gì ra mạng

### Requirement: Có khuôn an toàn
Bản giao việc MUST yêu cầu đọc trước, trình kế hoạch, chờ duyệt, mở PR và không merge.

#### Scenario: Chưa điền tiêu chí xong
- **WHEN** người dùng để trống phần thế nào là xong
- **THEN** app nhắc điền trước khi sao chép
