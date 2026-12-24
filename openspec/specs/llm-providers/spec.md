# llm-providers Specification

## Purpose

Cho người dùng tự chọn hãng AI, giữ key an toàn, và biết kết nối có dùng được không.

## Requirements

### Requirement: Khai báo hãng AI
Người dùng MUST thêm, sửa, tắt và xoá được hãng từ một danh mục có sẵn, hoặc tự thêm bất kỳ nơi nào tương thích OpenAI bằng tên và địa chỉ. Danh mục MUST là dữ liệu, tách khỏi code. App MUST NOT ghi cứng model hoặc key.

#### Scenario: Thêm hãng trong danh mục
- **WHEN** người dùng chọn một hãng trong danh mục và nhập key
- **THEN** hãng nằm ở phần Đã kết nối mà không phải nhập địa chỉ

#### Scenario: Thêm hãng ngoài danh mục
- **WHEN** người dùng nhập tên, địa chỉ và key của một nơi tương thích OpenAI
- **THEN** hãng hiện với tên đó và model của nó được liệt kê như mọi hãng khác

#### Scenario: Xoá một hãng
- **WHEN** người dùng xoá một hãng và xác nhận
- **THEN** cấu hình và key của hãng đó đều bị xoá

#### Scenario: Chưa có hãng nào
- **WHEN** người dùng chưa khai báo hãng nào
- **THEN** app vẫn chạy và Settings hướng dẫn cách thêm

#### Scenario: Nâng cấp từ bản trước
- **WHEN** người dùng đã có hãng, key và model mặc định rồi cập nhật app
- **THEN** tất cả còn nguyên và không phải nhập lại key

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

#### Scenario: Hãng không cho biết key đúng hay sai
- **WHEN** hãng trả danh sách model cho cả key sai
- **THEN** Settings nói chưa xác nhận được key và mời thử một model

### Requirement: Chọn model mặc định
App MUST tải danh sách model từ hãng, cho tìm theo tên, và cho chọn một model mặc định từ bộ chọn chung. Danh sách MUST ghi giá, nguồn của giá, và ghi rõ khi không biết giá.

#### Scenario: Vừa thêm Ollama hoặc địa chỉ
- **WHEN** người dùng thêm hãng trên máy, thêm hoặc đổi một địa chỉ
- **THEN** danh sách model của nơi đó tự hiện ra, không cần bấm thêm

#### Scenario: Vừa lưu key
- **WHEN** người dùng lưu một key
- **THEN** app kiểm tra key, và key không bị từ chối thì danh sách model tự hiện ra

#### Scenario: Model đã chọn biến mất
- **WHEN** model mặc định không còn trong danh sách của hãng
- **THEN** Settings báo cần chọn lại, app không tự đổi sang model khác

### Requirement: Bật tắt từng model
Người dùng MUST bật, tắt được từng model của một hãng. Model mới của hãng MUST mặc định bật.

#### Scenario: Tắt một model
- **WHEN** người dùng tắt một model
- **THEN** model đó không còn trong phần dùng được của bộ chọn

### Requirement: Bộ chọn model chung
Mọi chỗ cần chọn model MUST dùng cùng một bộ chọn, liệt kê toàn bộ model đang dùng được của mọi hãng đã kết nối, gom theo hãng và tìm được theo tên. Mỗi model MUST ghi giá và việc dữ liệu có rời máy hay không.

#### Scenario: Nhiều hãng
- **WHEN** người dùng đã kết nối ba hãng và mở bộ chọn
- **THEN** model dùng được của cả ba cùng hiện, chia theo hãng

#### Scenario: Model chưa dùng được
- **WHEN** model bị chặn vì thiếu key, chưa rõ giá, hạn mức là 0 hoặc hãng không kết nối được
- **THEN** model hoặc hãng đó nằm riêng, không chọn được, kèm lý do và chỗ để sửa

#### Scenario: Một hãng lỗi
- **WHEN** một hãng không trả lời
- **THEN** model của các hãng khác vẫn hiện và chọn được

#### Scenario: Chỉ dùng bàn phím
- **WHEN** người dùng mở bộ chọn, gõ tên và chọn chỉ bằng bàn phím
- **THEN** model được chọn và trình đọc màn hình đọc được tên của nó
