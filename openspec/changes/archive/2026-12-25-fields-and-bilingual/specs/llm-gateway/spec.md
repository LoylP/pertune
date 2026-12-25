# llm-gateway

## MODIFIED Requirements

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
