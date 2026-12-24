# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
