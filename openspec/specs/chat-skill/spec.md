# chat-skill Specification

## Purpose

Dựng Pertune trong khung chat AI bằng tài khoản của người dùng. Sẽ bỏ ở M5 theo quyết định 0008.

## Requirements

### Requirement: Dựng Pertune trong khung chat AI
Repo MUST cung cấp một skill theo chuẩn Agent Skills để AI tìm tin, điền dữ liệu và tạo trang Pertune bằng tài khoản của người dùng, không cần cài app hay API key.

#### Scenario: Dùng trong Claude
- **WHEN** người dùng tải skill lên Claude và nhờ dựng Pertune cho một nghề
- **THEN** họ nhận được một trang có tin, lĩnh vực đó và model mạnh

#### Scenario: Nơi không đăng được trang
- **WHEN** sản phẩm AI không có chỗ đăng trang
- **THEN** người dùng nhận được một file mở bằng trình duyệt

### Requirement: AI chỉ điền dữ liệu
Bộ kiểm tra MUST từ chối dữ liệu thiếu phần, quá dài, hoặc link không phải HTTPS trước khi tạo trang.

#### Scenario: Dữ liệu sai
- **WHEN** một tin thiếu link
- **THEN** không có trang nào được tạo và AI được báo đúng chỗ cần sửa

#### Scenario: Chữ có mã lạ
- **WHEN** nội dung chứa thẻ HTML hoặc script
- **THEN** trang hiện nó như chữ thường

### Requirement: Cùng giao diện với source
Trang trong skill MUST được dựng từ chính `web/`, chỉ thay nơi lấy dữ liệu và nơi giữ địa chỉ trang. Skill MUST yêu cầu AI đăng nguyên file, không vẽ lại. Các trang không có ý nghĩa trong khung chat MUST được ẩn khỏi menu.

#### Scenario: So với app
- **WHEN** app và trang skill mở cùng dữ liệu, cùng cỡ màn hình
- **THEN** phần nội dung của mọi trang chung giống nhau từng điểm ảnh

#### Scenario: Sửa giao diện
- **WHEN** `web/` đổi mà trang trong skill chưa dựng lại
- **THEN** kiểm tra chung báo lỗi

#### Scenario: Không đăng được nguyên file
- **WHEN** nơi chat không nhận file làm sẵn
- **THEN** người dùng nhận được file đó, không phải một trang AI tự vẽ

### Requirement: Không gắn với một hãng
Các bước chung MUST NOT cần tính năng riêng của một hãng. Phần riêng của từng hãng nằm trong một file tham khảo.

#### Scenario: Đổi sang hãng khác
- **WHEN** người dùng đưa cùng skill cho một AI khác biết tìm trên mạng
- **THEN** AI đó tạo được trang cùng khuôn

### Requirement: Không lẫn với dữ liệu của app
Skill MUST NOT đọc dữ liệu của app hoặc chứa dữ liệu người dùng, và MUST nói rõ điều người dùng kể trong khung chat nằm ở hãng AI đó.

#### Scenario: Có cả app và skill
- **WHEN** người dùng dùng cả hai
- **THEN** dữ liệu chỉ đi từ khung chat sang app khi người dùng tự nhập file
