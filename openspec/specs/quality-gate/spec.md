# quality-gate Specification

## Purpose

Một lệnh duy nhất trả lời câu hỏi "bản này có ổn không", giống nhau trên máy người dùng và trên GitHub.

## Requirements

### Requirement: Một lệnh kiểm tra chung
Repo MUST có một lệnh chạy hết kiểm tra định dạng, kiểu dữ liệu, test, ranh giới module và mở thử app trong trình duyệt.

#### Scenario: Mọi thứ đạt
- **WHEN** tất cả kiểm tra đạt
- **THEN** lệnh kết thúc với mã 0

#### Scenario: Một phần hỏng
- **WHEN** bất kỳ kiểm tra nào thất bại
- **THEN** lệnh kết thúc với mã khác 0 và cho thấy phần nào hỏng

### Requirement: CI chạy đúng lệnh đó
CI MUST chạy cùng lệnh kiểm tra chung cho mỗi pull request và mỗi lần cập nhật `main`, với quyền chỉ đọc repo.

#### Scenario: Pull request có lỗi
- **WHEN** một pull request làm lệnh kiểm tra thất bại
- **THEN** GitHub hiện trạng thái đỏ trên pull request đó

### Requirement: Hai đầu không lệch kiểu dữ liệu
Kiểm tra MUST thất bại khi kiểu dữ liệu của giao diện không khớp với API hiện tại.

#### Scenario: Đổi API mà quên sinh lại
- **WHEN** API đổi nhưng file kiểu dữ liệu chưa được sinh lại
- **THEN** kiểm tra thất bại và nêu lệnh cần chạy

### Requirement: Thư viện bị khoá và đủ tuổi
Mọi thư viện MUST được khoá phiên bản. Việc chọn phiên bản mới MUST bỏ qua bản phát hành dưới 14 ngày, trừ ngoại lệ ghi rõ cho bản vá bảo mật.

#### Scenario: File khoá không khớp
- **WHEN** khai báo thư viện và file khoá lệch nhau
- **THEN** kiểm tra thất bại thay vì tự cập nhật
