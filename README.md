# Pertune

**Your personal agentic AI, tuned to you.** It runs on your own machine; your data stays there.

Pertune biến những gì đang xảy ra trong AI thành quyết định và hành động cho riêng bạn, trong khoảng 5 phút mỗi ngày.

> Trạng thái: đã xong M3. Đã lấy tin và bảng xếp hạng model, kết nối và thử được AI, và Claude hỏi được Pertune. Chưa có thẻ chọn riêng cho bạn. Xem [lộ trình](docs/PRODUCT.md#lộ-trình).

## Chạy thử

Cần có sẵn: [uv](https://docs.astral.sh/uv/) 0.13 trở lên, [Node.js](https://nodejs.org/) 26 trở lên, `git` và `make`. Dùng được trên macOS và Linux.

```sh
make app
```

Lần đầu mất thêm thời gian để tải thư viện. Sau đó trình duyệt mở http://127.0.0.1:4747. Bấm Ctrl+C trong Terminal để dừng.

Cổng 4747 đang bận thì chọn cổng khác: `PERTUNE_PORT=4800 make app`.

Terminal cũng in một link mở app dùng một lần, phòng khi trình duyệt không tự mở hoặc bạn muốn dùng trình duyệt khác.

Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Chỉ tài khoản của bạn trên máy đọc được.

## Tin và bảng model

Pertune tự lấy tin khi mở app, rồi mỗi 6 giờ khi còn mở. Phần này không dùng AI, không cần key, không tốn tiền.

- **Tin mới:** tin gốc từ khoảng 20 nguồn có sẵn. Thêm nguồn trong Settings bằng cách dán địa chỉ trang web, RSS hoặc repo GitHub.
- **Model mạnh:** 10 model đứng đầu cho từng loại việc, từ [Arena](https://arena.ai/leaderboard) (CC BY 4.0) và [Epoch AI](https://epoch.ai/eci) (CC BY).
- **Settings → Pipeline:** lần chạy cuối, lỗi của từng nguồn, bật tắt và chạy lại.

Mỗi nguồn thấy địa chỉ mạng của máy bạn, như khi bạn mở bằng trình duyệt. Pertune không gửi gì khác về bạn. Đừng thêm link RSS riêng có mã bí mật.

Muốn thêm nguồn có sẵn: thêm một dòng vào `backend/src/pertune/collect/sources.json`.

## Hỏi Pertune từ Claude

Dùng thử với dữ liệu hư cấu, không cần mở app: chạy `make mcp-demo`, rồi chạy lệnh nó in ra.

Dùng thật: vào **Settings → Claude**, bật **Cho Claude hỏi Pertune**, sao chép lệnh và chạy một lần trong Terminal. Mở phiên Claude Code mới rồi hỏi, ví dụ: "Tuần này có gì mới về agent?" hoặc "Model nào mạnh để lập trình web?".

- Claude chỉ đọc được một file riêng gồm tin từ nguồn có sẵn và bảng model. Nguồn bạn tự thêm, từ khoá bạn đặt, key và mức dùng AI không nằm trong file đó. Tắt công tắc thì file bị xoá.
- Những gì Claude tra được sẽ gửi tới Anthropic cùng câu hỏi của bạn.
- Tin là nội dung từ Internet và có thể chứa lời dụ AI. Hãy để Claude Code hỏi bạn trước khi sửa file hoặc chạy lệnh.
- App tắt thì Claude vẫn trả lời bằng dữ liệu của lần mở gần nhất, kèm ngày của tin mới nhất.
- Chuyển thư mục repo thì gỡ kết nối rồi chạy lại lệnh trong Settings.

## Kết nối AI

Vào **Settings**, chọn một hãng trong mục **Thêm hãng**, nhập key rồi bấm **Kết nối**. Model của hãng tự hiện ra. Mọi chỗ cần chọn model đều liệt kê model đang dùng được của tất cả hãng đã kết nối.

- **Trên máy:** Ollama hoặc LM Studio, không cần key. Mở chương trình đó trước. Model Ollama có chữ `cloud` gửi dữ liệu ra ngoài máy; Settings ghi rõ model nào như vậy.
- **Trên mạng:** OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek và nhiều hãng khác. Hạn mức ban đầu là 0 USD, nên model tính tiền chỉ chạy được khi bạn nâng hạn mức.
- **Hãng khác:** nơi bất kỳ tương thích OpenAI, qua HTTPS hoặc trên chính máy này.

Nhiều hãng không cho biết giá qua API. Khi đó Pertune dùng giá tham khảo từ [models.dev](https://models.dev), có thể sai, và bạn sửa được. Pertune chỉ tải danh sách chung, không gửi tên hãng hay model bạn dùng.

Muốn thêm một hãng vào danh mục: thêm một dòng vào `backend/src/pertune/llm/providers.json`.

Trang **Mức dùng AI** cho xem token và chi phí theo tháng, theo từng model và từng việc.

Key nằm trong Keychain (macOS) hoặc Secret Service (Linux), không bao giờ nằm trong file của Pertune. Chương trình khác chạy bằng cùng bản Python vẫn có thể đọc key, nên hãy tạo key riêng cho Pertune và đặt hạn mức cả ở phía hãng.

## Kiểm tra

```sh
make check
```

Lệnh này chạy mọi kiểm tra, giống hệt trên GitHub. Lần đầu nó tải thêm một bản Chromium để thử app.

## Tài liệu

- [Sản phẩm](docs/PRODUCT.md): làm gì, không làm gì
- [Kiến trúc](docs/ARCHITECTURE.md): các phần và ranh giới dữ liệu
- [Trạng thái](docs/STATE.md): đang ở đâu, việc kế tiếp

Giấy phép [MIT](LICENSE).
