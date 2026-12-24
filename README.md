# Pertune

**Your personal agentic AI, tuned to you.** It runs on your own machine; your data stays there.

Pertune biến những gì đang xảy ra trong AI thành quyết định và hành động cho riêng bạn, trong khoảng 5 phút mỗi ngày.

> Trạng thái: đã xong M1. Đã có Settings để kết nối và thử AI, chưa thu thập tin. Xem [lộ trình](docs/PRODUCT.md#lộ-trình).

## Chạy thử

Cần có sẵn: [uv](https://docs.astral.sh/uv/) 0.13 trở lên, [Node.js](https://nodejs.org/) 26 trở lên, `git` và `make`. Dùng được trên macOS và Linux.

```sh
make app
```

Lần đầu mất thêm thời gian để tải thư viện. Sau đó trình duyệt mở http://127.0.0.1:4747. Bấm Ctrl+C trong Terminal để dừng.

Cổng 4747 đang bận thì chọn cổng khác: `PERTUNE_PORT=4800 make app`.

Terminal cũng in một link mở app dùng một lần, phòng khi trình duyệt không tự mở hoặc bạn muốn dùng trình duyệt khác.

Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Chỉ tài khoản của bạn trên máy đọc được.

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
