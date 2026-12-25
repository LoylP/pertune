# llm-gateway Specification

## Purpose

Là cửa duy nhất cho mọi lời gọi AI, để dữ liệu riêng tư bị chặn trước khi rời máy dù phần khác của app có lỗi.

## Requirements

### Requirement: Kiểm tra nhãn trước khi kết nối
Cổng MUST xét nhãn của từng đoạn nội dung trước khi mở kết nối, và áp dụng nhãn nghiêm nhất cho cả yêu cầu. Nội dung thiếu nhãn hoặc nhãn lạ MUST bị coi là PRIVATE.

#### Scenario: Một đoạn PRIVATE lẫn trong yêu cầu
- **WHEN** yêu cầu có chín đoạn PUBLIC và một đoạn PRIVATE
- **THEN** cổng từ chối cả yêu cầu và không có kết nối mạng nào được mở

#### Scenario: Thiếu nhãn
- **WHEN** một đoạn không có nhãn
- **THEN** cổng từ chối như với PRIVATE

### Requirement: PRIVATE bị từ chối ở mọi hãng
Cổng MUST từ chối dữ liệu PRIVATE với mọi hãng, gồm cả model trên máy. Settings MUST NOT có cách nới luật này.

#### Scenario: Gửi PRIVATE tới Ollama
- **WHEN** yêu cầu PRIVATE nhắm tới Ollama trên máy
- **THEN** cổng từ chối

### Requirement: TOPIC chỉ tới nơi không lưu dữ liệu
Cổng MUST chỉ gửi TOPIC tới OpenRouter với yêu cầu không lưu và không thu thập dữ liệu, hoặc tới model Ollama đã xác nhận chạy trên máy. Ngoại lệ duy nhất: việc tìm và viết lĩnh vực được gửi TOPIC tới hãng mà người dùng đã thấy tên và duyệt cùng các câu tìm. Mọi trường hợp khác MUST chỉ nhận PUBLIC.

#### Scenario: TOPIC tới OpenRouter
- **WHEN** yêu cầu TOPIC được gửi tới OpenRouter
- **THEN** yêu cầu có `provider.zdr` là true và `provider.data_collection` là "deny"

#### Scenario: Lĩnh vực đã duyệt
- **WHEN** người dùng duyệt câu tìm với nơi nhận là Gemini
- **THEN** cổng cho gửi đúng các câu đó và trang tìm được tới Gemini

#### Scenario: Đổi hãng sau khi duyệt
- **WHEN** người dùng đổi sang hãng khác chưa được duyệt cho lĩnh vực này
- **THEN** cổng từ chối trước khi kết nối và app hỏi lại

#### Scenario: TOPIC tới Gemini
- **WHEN** yêu cầu TOPIC ngoài ngoại lệ trên nhắm tới Gemini
- **THEN** cổng từ chối trước khi kết nối

#### Scenario: TOPIC tới hãng khác
- **WHEN** yêu cầu TOPIC ngoài ngoại lệ trên nhắm tới OpenAI, Anthropic hoặc bất kỳ hãng nào khác trong danh mục
- **THEN** cổng từ chối trước khi kết nối

### Requirement: Model Ollama trên mây không được coi là trên máy
Cổng MUST xác nhận model Ollama chạy trên máy trước khi gửi TOPIC. Không xác nhận được thì MUST coi là chạy trên mạng. Settings MUST ghi rõ model nào chạy trên mây.

#### Scenario: Model Ollama trên mây
- **WHEN** Ollama cho biết model được chạy ở máy chủ từ xa
- **THEN** Settings ghi model đó gửi dữ liệu ra ngoài và cổng từ chối TOPIC

### Requirement: Nhật ký không có nội dung
Mỗi lời gọi, kể cả bị từ chối, MUST được ghi thời gian, hãng, model, nhãn, số token, chi phí và kết quả. Nhật ký MUST NOT chứa câu hỏi, câu trả lời hoặc key.

#### Scenario: Xem nhật ký
- **WHEN** người dùng mở trang mức dùng AI
- **THEN** thấy các lời gọi gần nhất, gồm cả lần bị từ chối và lý do

### Requirement: Theo dõi mức dùng
App MUST có trang cho xem theo tháng số lần gọi, token vào, token ra và chi phí của từng model và từng việc. Trang MUST tách lời gọi bị Pertune chặn khỏi lời gọi đã gửi, và ghi rõ số nào là ước tính hoặc thiếu token.

#### Scenario: Xem tháng này
- **WHEN** người dùng mở trang sau khi đã dùng hai model
- **THEN** mỗi model có một dòng và tổng chi phí khớp với số đã dùng trong hạn mức

#### Scenario: Hãng không báo token
- **WHEN** một lời gọi không có số token
- **THEN** trang nói có lời gọi thiếu token, không hiện như thể là 0

### Requirement: Mỗi lời gọi khai việc của nó
Mỗi lời gọi MUST khai nó phục vụ việc gì trong một danh sách cố định.

#### Scenario: Thêm một việc dùng AI
- **WHEN** một tính năng mới bắt đầu gọi AI
- **THEN** việc đó có dòng riêng trên trang mức dùng

### Requirement: Tắt hết AI
Người dùng MUST tắt được mọi lời gọi AI bằng một công tắc. Khi tắt, cổng MUST từ chối mọi yêu cầu.

#### Scenario: Công tắc đang tắt
- **WHEN** AI đang tắt và có yêu cầu PUBLIC tới model miễn phí
- **THEN** cổng từ chối và không mở kết nối

### Requirement: Thử model bằng câu mẫu
Nút thử model MUST cho chọn bất kỳ model đang dùng được, chỉ gửi một câu mẫu cố định, công khai, và đi qua cùng cổng với mọi lời gọi khác.

#### Scenario: Thử thành công
- **WHEN** người dùng bấm thử model đã chọn
- **THEN** trang hiện câu đã gửi, câu trả lời, thời gian và chi phí hoặc "không rõ"

#### Scenario: Thử model khác model mặc định
- **WHEN** người dùng chọn một model khác để thử
- **THEN** model đó được gọi và model mặc định giữ nguyên

### Requirement: Model bị tắt không được gọi
Cổng MUST từ chối lời gọi tới model người dùng đã tắt, kể cả khi đó là model mặc định.

#### Scenario: Tắt model mặc định
- **WHEN** người dùng tắt model mặc định rồi có việc gọi nó
- **THEN** cổng từ chối trước khi kết nối và Settings báo cần chọn lại
