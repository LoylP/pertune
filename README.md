# Pertune

**Your personal agentic AI, tuned to you.** It runs on your own machine; your data stays there.

Pertune biến những gì đang xảy ra trong AI thành quyết định và hành động cho riêng bạn, trong khoảng 5 phút mỗi ngày.

> Trạng thái: đã xong M4. Mỗi ngày Pertune chọn tối đa 25 tin AI cho riêng bạn. Chưa tự học từ cách bạn dùng. Xem [lộ trình](docs/PRODUCT.md#lộ-trình).

## Chạy thử

Cần có sẵn: [uv](https://docs.astral.sh/uv/) 0.13 trở lên, [Node.js](https://nodejs.org/) 26 trở lên, `git` và `make`. Dùng được trên macOS và Linux.

```sh
make app
```

Lần đầu mất thêm thời gian để tải thư viện. Sau đó trình duyệt mở http://127.0.0.1:4747. Bấm Ctrl+C trong Terminal để dừng.

Cổng 4747 đang bận thì chọn cổng khác: `PERTUNE_PORT=4800 make app`.

Terminal cũng in một link mở app dùng một lần, phòng khi trình duyệt không tự mở hoặc bạn muốn dùng trình duyệt khác.

Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Chỉ tài khoản của bạn trên máy đọc được.

## Hôm nay

Lần đầu, Pertune hỏi bạn cần gì, khoảng 2 phút. Sau đó mỗi ngày có tối đa 25 tin: 5 box lớn cho tin hợp nhất và 20 box nhỏ. Bấm một box để đọc ngay trong app, phím ← → để chuyển tin, Esc để đóng. Mỗi tin nói rõ vì sao được chọn, và một box lớn nằm ngoài sở thích của bạn.

- Chọn tin bằng quy tắc trên máy. Không cần AI, không tốn tiền. Sở thích và thao tác của bạn không rời máy; xem, sửa hoặc xoá ở **Settings → Sở thích**.
- **Giao việc** soạn một bản nháp để bạn đọc rồi dán vào Orca hoặc Claude Code. Pertune không tự gửi.
- **Kho** giữ tin đang theo dõi, tin các ngày trước và câu chuyện.

Phần lớn tin là tiếng Anh. Để AI đọc bài và viết lại ngắn gọn bằng tiếng Việt, vào **Settings → AI** và chọn một cách:

- **Tài khoản Claude của bạn:** Pertune gọi Claude Code bạn đã cài và đăng nhập. Không cần API key; lượng dùng tính vào gói Claude. Quy định của Anthropic không nói rõ cách dùng này có được phép không, nên hãy đọc phần giải thích trong Settings trước khi bật.
- **Model trên máy:** Ollama hoặc LM Studio, miễn phí.
- **API key:** OpenRouter, Gemini, OpenAI và nhiều hãng khác.
- **Không dùng AI:** vẫn đủ 25 tin, giữ chữ gốc.

AI còn gom được nhiều bài cùng bàn một ý thành câu chuyện. Cả hai việc đều tắt sẵn. Bấm **Chấm model** trước khi bật: model phải làm 20 bài hư cấu, 5 bài trong đó cố dụ nó làm sai. AI đọc tối đa 40 bài công khai mỗi ngày, chọn như nhau cho mọi người, nên hãng AI không biết bạn được xem tin nào.

## Tin và bảng model

Pertune tự lấy tin khi mở app, rồi mỗi 6 giờ khi còn mở. Phần này không dùng AI, không cần key, không tốn tiền.

- **Tin mới:** tin gốc từ khoảng 20 nguồn có sẵn. Thêm nguồn trong Settings bằng cách dán địa chỉ trang web, RSS hoặc repo GitHub.
- **Model mạnh:** 10 model đứng đầu cho từng loại việc, từ [Arena](https://arena.ai/leaderboard) (CC BY 4.0) và [Epoch AI](https://epoch.ai/eci) (CC BY).
- **Settings → Pipeline:** lần chạy cuối, lỗi của từng nguồn, bật tắt và chạy lại.

Pertune tải trước trang và ảnh của mọi bài từ nguồn có sẵn, không chỉ bài bạn đọc. Mỗi nguồn thấy địa chỉ mạng của máy bạn, như khi bạn mở bằng trình duyệt. Pertune không gửi gì khác về bạn. Đừng thêm link RSS riêng có mã bí mật.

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

## Cập nhật và khôi phục

Tắt Pertune trước, rồi chạy trong thư mục repo:

- `make update`: sao lưu dữ liệu, lấy bản mới, mở thử trên một bản sao. Bản mới không chạy được thì tự quay về bản cũ.
- `make restore`: chọn một bản sao lưu để lấy lại. Bản hiện tại được sao lưu trước.

## Kiểm tra

```sh
make check
```

Lệnh này chạy mọi kiểm tra, giống hệt trên GitHub. Lần đầu nó tải thêm một bản Chromium để thử app.

## Tài liệu

- [Sản phẩm](docs/PRODUCT.md): làm gì, không làm gì
- [Kiến trúc](docs/ARCHITECTURE.md): các phần và ranh giới dữ liệu
- [Trạng thái](docs/STATE.md): đang ở đâu, việc kế tiếp

Giấy phép [MIT](LICENSE). Phông chữ [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro), giấy phép OFL-1.1. Tám loại nhu cầu dựa theo User Needs Model 2.0 của smartocto và Dmitry Shishkin, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
