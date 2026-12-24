# llm-providers Specification

## Purpose

Cho người dùng tự chọn hãng AI, giữ key an toàn, và biết kết nối có dùng được không.

## Requirements

### Requirement: Khai báo hãng AI
Người dùng MUST thêm, sửa, tắt và xoá được Gemini, OpenRouter, Ollama và địa chỉ tuỳ chỉnh tương thích OpenAI. App MUST NOT ghi cứng model hoặc key.

#### Scenario: Xoá một hãng
- **WHEN** người dùng xoá một hãng và xác nhận
- **THEN** cấu hình và key của hãng đó đều bị xoá

#### Scenario: Chưa có hãng nào
- **WHEN** người dùng chưa khai báo hãng nào
- **THEN** app vẫn chạy và Settings hướng dẫn cách thêm

### Requirement: Key chỉ nằm trong kho khoá
Key MUST chỉ được lưu trong kho khoá của hệ điều hành. Key MUST NOT xuất hiện trong CSDL, nhật ký, phản hồi API, thông báo lỗi hoặc giao diện sau khi lưu.

#### Scenario: Xem lại cấu hình
- **WHEN** người dùng mở lại Settings sau khi lưu key
- **THEN** trang chỉ cho biết đã có key và nút thay key

#### Scenario: Dữ liệu gửi lên không hợp lệ
- **WHEN** yêu cầu lưu key sai định dạng
- **THEN** thông báo lỗi không chứa key vừa gửi

#### Scenario: Hãng trả lỗi có chứa key
- **WHEN** hãng AI trả về lỗi nhắc lại key
- **THEN** key không có trong phản hồi của app, nhật ký và màn hình Terminal

### Requirement: Không có kho khoá thì không lưu key
Khi không có kho khoá an toàn, app MUST từ chối lưu key và nói lý do. App MUST NOT lưu tạm ra file.

#### Scenario: Linux không có kho khoá
- **WHEN** người dùng lưu key trên máy không có kho khoá được hỗ trợ
- **THEN** app từ chối, nêu lý do, và Ollama vẫn dùng được

### Requirement: Địa chỉ tuỳ chỉnh an toàn
Địa chỉ MUST dùng HTTPS, trừ khi trỏ về chính máy này. App MUST chặn địa chỉ mạng nội bộ, kiểm tra trên địa chỉ IP thật sự kết nối tới, và MUST NOT đi theo chuyển hướng.

#### Scenario: Tên miền trỏ vào mạng nội bộ
- **WHEN** một tên miền công khai phân giải ra địa chỉ IP nội bộ
- **THEN** app không kết nối và nói lý do

#### Scenario: Máy chủ chuyển hướng
- **WHEN** máy chủ trả về chuyển hướng
- **THEN** app dừng, không gửi key tới địa chỉ mới

### Requirement: Key gắn với địa chỉ
Key MUST chỉ được gửi tới địa chỉ mà người dùng đã nhập key cho nó.

#### Scenario: Đổi địa chỉ
- **WHEN** người dùng đổi địa chỉ của một hãng đã có key
- **THEN** key cũ bị xoá và người dùng phải nhập lại

### Requirement: Kiểm tra kết nối
Người dùng MUST kiểm tra được kết nối mà không tốn tiền. Kết quả MUST phân biệt key sai, không kết nối được, bị giới hạn, và hãng lỗi.

#### Scenario: Key sai
- **WHEN** hãng từ chối key
- **THEN** Settings báo key không đúng, không báo thành công chỉ vì tải được danh sách model

### Requirement: Chọn model mặc định
App MUST tải danh sách model từ hãng, cho tìm theo tên, và cho chọn một model mặc định. Danh sách MUST ghi giá khi hãng có cung cấp, và ghi rõ khi không biết giá.

#### Scenario: Vừa thêm Ollama hoặc địa chỉ
- **WHEN** người dùng thêm Ollama, thêm hoặc đổi một địa chỉ
- **THEN** danh sách model của nơi đó tự hiện ra để chọn

#### Scenario: Vừa lưu key
- **WHEN** người dùng lưu một key
- **THEN** app kiểm tra key, và key đúng thì danh sách model tự hiện ra để chọn

#### Scenario: Model đã chọn biến mất
- **WHEN** model mặc định không còn trong danh sách của hãng
- **THEN** Settings báo cần chọn lại, app không tự đổi sang model khác
