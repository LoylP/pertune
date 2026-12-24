# Proposal

## Why

Settings của M1 chỉ có bốn lựa chọn cố định và một model mặc định chọn trong từng thẻ hãng. Người dùng muốn cách làm quen thuộc của các nền tảng như Dify: có danh mục nhiều hãng để kết nối, rồi ở mọi chỗ cần model thì một bộ chọn liệt kê tất cả model đã thiết lập và đang dùng được.

## What Changes

Bạn sẽ thấy:
- **Settings → Hãng AI** chia hai phần: **Đã kết nối** và **Thêm hãng**. Phần thêm có ô tìm và khoảng 18 hãng: OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Groq, Mistral, xAI, Qwen, Moonshot, Z.ai, Together, Fireworks, Cerebras, NVIDIA, Cohere, và trên máy là Ollama, LM Studio.
- **Hãng khác**: đặt tên, dán địa chỉ, nhập key nếu cần. Dùng được với mọi nơi tương thích OpenAI, nên không bị giới hạn trong danh mục.
- Kết nối xong thì model tự hiện. Mỗi model có công tắc bật, tắt.
- **Một bộ chọn model chung**: gom theo hãng, có ô tìm, liệt kê toàn bộ model đang dùng được của mọi hãng đã kết nối. Model chưa dùng được nằm riêng, kèm lý do và cách sửa.
- **Thử model** chọn được bất kỳ model nào, không cần đổi model mặc định trước.
- **Giá tham khảo** điền sẵn từ models.dev cho hãng không công bố giá qua API, để không phải tự gõ. Bạn sửa được.

Bên dưới:
- Danh mục hãng là một file dữ liệu. Thêm hãng tương thích OpenAI là thêm một mục, không sửa code.
- Luật dữ liệu giữ nguyên: hãng mới chỉ nhận PUBLIC. Key vẫn chỉ nằm trong kho khoá.
- Hãng, key và model đang có được giữ lại khi nâng cấp.

Không làm trong đợt này:
- Trang chat. Pertune chưa có trang này và `docs/PRODUCT.md` chưa định làm. Bộ chọn được làm để dùng lại ở mọi nơi sau này.
- Gán model riêng cho từng việc: đến M4 mới có việc đầu tiên dùng AI. Khi đó dùng lại bộ chọn này.
- Nhiều key cho một hãng, chia tải, model embedding, giọng nói, tạo ảnh.
- Azure, AWS Bedrock, Vertex: cách đăng nhập khác hẳn.

## Capabilities

### New Capabilities
Không có.

### Modified Capabilities
- `llm-providers`: danh mục hãng, hãng tự thêm có tên, bật tắt model, bộ chọn chung.
- `llm-gateway`: thử bất kỳ model đang dùng được; model bị tắt thì bị từ chối.
- `spending-limit`: dùng giá tham khảo khi hãng không công bố giá.

## Impact

- Không thêm thư viện.
- Một kết nối mới ra ngoài: `https://models.dev/api.json`, tải danh sách giá công khai. Không gửi key, tên hãng hay model bạn dùng. Tắt AI thì không tải.
- Đổi cấu trúc CSDL một bước, có sao lưu trước như thường lệ.
- Cần bạn tự làm: thử bằng key thật của hãng bạn có. Mục này gộp cả việc còn nợ từ M1.
