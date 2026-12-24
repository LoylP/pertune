# Design

## Context

Đã kiểm tra ngày 2026-12-24 bằng cách gọi `GET /models` không key và với key giả:

| Điều | Kết quả |
|---|---|
| 14 hãng ngoài Gemini và OpenRouter | Địa chỉ đều trả lời. 13 hãng báo key sai: 12 bằng 401, xAI bằng 400 "Incorrect API key"; cổng hiện tại nhận ra cả hai |
| NVIDIA | Trả danh sách model cả khi key sai, nên không dùng để xác nhận key |
| Anthropic | Nhận `Authorization: Bearer`. Danh sách mặc định 20 model mỗi trang, tối đa 1000. Tài liệu nói lớp tương thích OpenAI chủ yếu để thử và so sánh, không phải giải pháp lâu dài |
| OpenAI | `max_tokens` đã lỗi thời và bị một số model suy luận từ chối; phải dùng `max_completion_tokens` |
| models.dev | Giấy phép MIT, USD trên một triệu token, 7,4 MB, có đủ 16 hãng trên mạng. Do cộng đồng cập nhật, không cam kết chính xác. NVIDIA ghi giá 0 cho cả 23 model |

Chưa thử: key đúng của bất kỳ hãng nào, và LM Studio thật.

Dify: hãng có model định sẵn chỉ cần key; hãng tuỳ chỉnh cần khai thêm; tài liệu không nói rõ bộ chọn lọc model thế nào.

## Goals / Non-Goals

**Goals:** thêm hãng không cần sửa code; một nguồn duy nhất trả lời "model nào đang dùng được".

**Non-Goals:** viết bộ nối riêng cho từng hãng; streaming; tự chuyển sang model khác.

## Decisions

### 1. Danh mục là dữ liệu
`llm/providers.json` ghi mã, tên, địa chỉ, có cần key không, trang lấy key, mã trên models.dev, và các khác biệt nhỏ: tên trường giới hạn token, đường dẫn danh sách model, danh sách có xác nhận được key không. Bốn loại hiện tại vẫn là bốn cách cư xử (`gemini`, `openrouter`, `ollama`, `custom`); hãng mới dùng cách `custom` với địa chỉ cố định. Luật nhãn tiếp tục dựa vào loại, nên hãng mới tự động chỉ nhận PUBLIC.

Đã cân nhắc lấy luôn địa chỉ hãng từ models.dev: không làm, vì nội dung từ Internet khi đó quyết định key được gửi đi đâu.

### 2. Một định nghĩa "đang dùng được"
Máy chủ tính, giao diện chỉ hiển thị. Model dùng được khi: AI đang bật, hãng đang bật, có key nếu cần, lần tải danh sách gần nhất thành công, model đang bật, tạo được chữ, và biết giá. Model tính tiền còn cần hạn mức lớn hơn 0. Không đạt thì trả một lý do cố định. Cổng vẫn tự kiểm tra lại lúc gọi; bộ chọn không phải hàng rào an toàn.

### 3. Nhớ danh sách model
Danh sách lưu trong CSDL để bộ chọn mở ngay và vẫn hiện khi một hãng chậm. Danh sách cũ hơn một giờ được tải lại khi mở Settings; giao diện gửi mỗi hãng một yêu cầu riêng, chạy cùng lúc. Một hãng lỗi chỉ làm mờ hãng đó. Chỉ lưu model bị tắt, nên model mới của hãng tự có mặt.

### 4. Giá
Thứ tự: hãng công bố qua API (OpenRouter) → người dùng khai → models.dev. Đổi so với bản được duyệt: giá hãng công bố đứng trước, vì nó chính xác và OpenRouter dùng nó làm mức trần khi gọi. Dùng mức cao nhất khi giá có nhiều bậc. Chi phí tính từ models.dev luôn ghi là ước tính. Giá 0 trên models.dev không được tin, phải do người dùng khai là miễn phí. Không khớp đúng mã model thì coi là chưa rõ giá, không đoán theo tên gần giống.

models.dev chỉ được dùng cho giá và việc model có tạo chữ không. Bản tải được cắt gọn (khoảng 80 KB) và lưu trên máy, tải lại sau 24 giờ. Tải lỗi thì dùng bản cũ và ghi ngày của giá.

### 5. Anthropic đi qua lớp tương thích
Đủ cho câu hỏi và trả lời ngắn hiện nay, và không cần thêm đường gọi thứ hai. Nếu M4 cần kết quả theo schema từ Anthropic thì xét lại API gốc.

### 6. Giao diện
Trang con cho từng hãng thay cho thẻ dài. Bộ chọn là một thành phần `ModelPicker` tự viết theo mẫu combobox, dùng được hết bằng bàn phím. Danh sách dài chỉ vẽ phần khớp ô tìm, tối đa 50 dòng mỗi hãng.

## Risks / Trade-offs

- [Giá models.dev thấp hơn thật] → hạn mức có thể bị vượt. Ghi rõ là tham khảo, cho sửa, và khuyên đặt thêm hạn mức ở trang của hãng.
- [Danh mục cũ đi khi hãng đổi địa chỉ] → vẫn thêm được bằng Hãng khác; sửa một dòng trong file dữ liệu.
- [Chưa có key thật để thử từng hãng] → mỗi hãng ghi trong `docs/STATE.md` là đã thử hay chưa.
- [Hãng ngoài danh mục khác chuẩn OpenAI] → nút Thử model báo lỗi trước khi dùng thật.

## Migration Plan

Một bước nâng cấp: thêm tên và mã danh mục cho hãng, bảng model đã tải, model bị tắt, giá tham khảo. Hãng cũ được gán mã theo loại. Key không phải nhập lại vì khoá lưu key không đổi. Quay lại bằng bản sao lưu.
