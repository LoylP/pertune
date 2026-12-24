# Spec Delta

## MODIFIED Requirements

### Requirement: TOPIC chỉ tới nơi không lưu dữ liệu
Cổng MUST chỉ gửi TOPIC tới OpenRouter với yêu cầu không lưu và không thu thập dữ liệu, hoặc tới model Ollama đã xác nhận chạy trên máy. Mọi hãng khác, trong hay ngoài danh mục, MUST chỉ nhận PUBLIC.

#### Scenario: TOPIC tới OpenRouter
- **WHEN** yêu cầu TOPIC được gửi tới OpenRouter
- **THEN** yêu cầu có `provider.zdr` là true và `provider.data_collection` là "deny"

#### Scenario: TOPIC tới Gemini
- **WHEN** yêu cầu TOPIC nhắm tới Gemini
- **THEN** cổng từ chối trước khi kết nối

#### Scenario: TOPIC tới hãng khác
- **WHEN** yêu cầu TOPIC nhắm tới OpenAI, Anthropic hoặc bất kỳ hãng nào khác trong danh mục
- **THEN** cổng từ chối trước khi kết nối

### Requirement: Thử model bằng câu mẫu
Nút thử model MUST cho chọn bất kỳ model đang dùng được, chỉ gửi một câu mẫu cố định, công khai, và đi qua cùng cổng với mọi lời gọi khác.

#### Scenario: Thử thành công
- **WHEN** người dùng bấm thử model đã chọn
- **THEN** trang hiện câu đã gửi, câu trả lời, thời gian và chi phí hoặc "không rõ"

#### Scenario: Thử model khác model mặc định
- **WHEN** người dùng chọn một model khác để thử
- **THEN** model đó được gọi và model mặc định giữ nguyên

## ADDED Requirements

### Requirement: Model bị tắt không được gọi
Cổng MUST từ chối lời gọi tới model người dùng đã tắt, kể cả khi đó là model mặc định.

#### Scenario: Tắt model mặc định
- **WHEN** người dùng tắt model mặc định rồi có việc gọi nó
- **THEN** cổng từ chối trước khi kết nối và Settings báo cần chọn lại
