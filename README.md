# Pertune

**Your personal agentic AI, tuned to you.** It runs on your own machine; your data stays there.

Ghi điều đang vướng bằng lời thường ngày. Pertune giúp biến nó thành việc, tìm giờ làm, và theo đến khi xong. Tắt hết AI vẫn dùng được trọn vẹn.

> Trạng thái: đã xong M6. Phần lõi chạy bằng quy tắc; Claude Code giúp tách ghi chú, đọc bản tin và gợi ý hướng giải quyết, chỉ khi bạn bấm. Mốc sau: xem [lộ trình](docs/PRODUCT.md#lộ-trình).

## Chạy thử

Cần có sẵn: [uv](https://docs.astral.sh/uv/) 0.13 trở lên, [Node.js](https://nodejs.org/) 26 trở lên, `git` và `make`. Dùng được trên macOS và Linux.

```sh
make app
```

Lần đầu mất thêm thời gian để tải thư viện. Sau đó trình duyệt mở http://127.0.0.1:4747. Bấm Ctrl+C trong Terminal để dừng.

Cổng 4747 đang bận thì chọn cổng khác: `PERTUNE_PORT=4800 make app`.

Terminal cũng in một link mở app dùng một lần, phòng khi trình duyệt không tự mở hoặc bạn muốn dùng trình duyệt khác.

Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Chỉ tài khoản của bạn trên máy đọc được.

## Ghi điều đang vướng

Bấm **⌘K** (Ctrl+K trên Linux) ở bất kỳ màn hình nào, hoặc nút **Ghi nhanh**, rồi gõ như đang nói:

> mai hỏi chị Hà vụ mẫu biên bản, 45p, gấp

- Pertune đọc ra ngày làm, hạn, thời lượng, mức gấp và người. Mục nào sai thì sửa ngay ở đó. **Enter** để tạo việc.
- **Esc** cất nguyên lời vào Ghi chú. Chữ đang gõ dở được lưu, tắt app mở lại vẫn còn.
- Gõ hoặc dán đoạn dài thì thành ghi chú. Bản gốc giữ nguyên, bạn bấm câu nào thì câu đó thành việc.
- `@` nhắc tới người hoặc việc, `/` mở danh sách lệnh.

"Trước thứ 6" được hiểu là hạn hết thứ 5. Chỗ nào không chắc, Pertune giữ nguyên chữ trong tên việc chứ không đoán lặng lẽ.

## Giờ làm

- Mỗi việc được **đề xuất** một giờ trống, vẽ bằng khung nét đứt. Bấm vào để xem lý do. Giờ bạn đã nhận không bao giờ tự dời.
- **Lịch** hiện cả tuần. Kéo khối để đổi giờ, hoặc chọn khối rồi dùng phím mũi tên. Trên điện thoại, chạm vào khối để đổi.
- Hôm nay quá nhiều việc thì Pertune nói thiếu bao nhiêu giờ và nên dời việc nào.
- Việc hôm trước chưa xong thì lần mở app kế tiếp Pertune hỏi từng việc: làm hôm nay, dời, chia nhỏ hay bỏ.
- Giờ làm, họp và nghỉ trưa đặt ở **Settings → Giờ làm việc**.

Mọi thay đổi đều có **Hoàn tác** (⌘Z). Mỗi ngày app sao lưu một lần và giữ 14 bản, xem ở **Settings → Dữ liệu**.

## Bản tin

- **Tin mới:** tối đa 25 tin AI mỗi ngày, chọn bằng quy tắc trên máy, không dùng AI. Muốn ưu tiên loại tin nào thì chọn ở **Settings → Bản tin**.
- **Cách làm:** AI đang giải được bài toán nào trong một nghề, bằng cách nào, ai đã đo. Có sẵn ba bộ: Xây dựng, Văn phòng, Kiếm tiền với AI. Thêm nghề của bạn thì cần một model AI, và bạn thấy rõ ai nhận gì trước khi gửi.
- Tin hay cách làm nào hợp với việc của bạn thì bấm **Thành việc**.

## Để Claude giúp

Không bắt buộc và tắt sẵn. Pertune chạy [Claude Code](https://code.claude.com/docs/en/setup) mà bạn tự cài và tự đăng nhập, không có nút đăng nhập riêng và không đọc thông tin đăng nhập.

Bật ở **Settings → Claude Code**. Claude chỉ chạy ở ba chỗ, mỗi lần bấm là một lời gọi:

- **Tách thành việc:** từ một ghi chú dài ra việc, điều đã chốt, câu còn hỏi. Ngày, hạn và thời lượng do quy tắc đọc lại từ câu gốc. Bạn nhận, sửa hoặc bỏ từng mục.
- **Đọc giúp tôi** ở Bản tin: dịch tiêu đề và chỉ ra tin nào giúp được việc nào. Bạn bỏ chọn được việc không muốn gửi.
- **Tìm hướng giải quyết** trong một việc: tối đa 3 hướng, mỗi hướng có bước đầu làm được ngay. Muốn có nguồn thì bạn duyệt câu tìm, rồi Pertune tìm ở arXiv, GitHub và Hacker News mà không gọi AI.

Điều nên biết:

- Phần gửi đi tới Anthropic, ngoài máy bạn. Pertune cho xem đúng phần đó và số token ước tính trước mỗi lần bấm. Lịch sử giữ 90 ngày, xoá được.
- Lời gọi tính vào gói Claude của bạn. Muốn trả bằng API key của mình thì chọn trong Settings và mở Pertune với biến `ANTHROPIC_API_KEY`; Pertune không lưu key này.
- Có hạn mức token mỗi tháng, ban đầu 200.000. Một ghi chú tốn khoảng 1.600, một bản tin 3.000 đến 6.000.
- **Dừng** tắt hẳn chương trình đang chạy. Phần đã chạy có thể vẫn bị tính.
- Claude Code được gọi không kèm công cụ nào: không đọc file, không chạy lệnh.

Pertune là dự án độc lập, không phải sản phẩm của Anthropic. Đọc [điều khoản của Claude Code](https://code.claude.com/docs/en/legal-and-compliance) trước khi dùng cho tổ chức.

## Giao cho Claude Code

Mở một việc, chọn **Giao cho Claude Code**, sửa bản nháp rồi sao chép. Bản này chỉ có lời của bạn và link. Pertune không tự gửi.

## Nâng cấp từ bản đọc tin

Dữ liệu cũ còn đủ từng dòng. Tin đang theo dõi, tin đã giao và bài toán đã lưu nằm ở **Settings → Dữ liệu cũ**. Phần AI tự viết lại tin, gom câu chuyện, và skill cho khung chat AI đã được gỡ.

## Nguồn tin và bảng model

Pertune tự lấy tin khi mở app, rồi mỗi 6 giờ khi còn mở. Phần này không dùng AI, không cần key, không tốn tiền.

- **Settings → Bản tin → Xem và sửa nguồn tin:** khoảng 20 nguồn có sẵn, bật tắt, thêm nguồn bằng cách dán địa chỉ trang web, RSS hoặc repo GitHub, xem lỗi của từng nguồn.
- **Settings → Model mạnh:** 10 model đứng đầu cho từng loại việc, từ [Arena](https://arena.ai/leaderboard) (CC BY 4.0) và [Epoch AI](https://epoch.ai/eci) (CC BY).

Mỗi nguồn thấy địa chỉ mạng của máy bạn, như khi bạn mở bằng trình duyệt. Pertune không gửi gì khác về bạn. Đừng thêm link RSS riêng có mã bí mật.

Muốn thêm nguồn có sẵn: thêm một dòng vào `backend/src/pertune/collect/sources.json`.

## Hỏi Pertune từ Claude

Dùng thử với dữ liệu hư cấu, không cần mở app: chạy `make mcp-demo`, rồi chạy lệnh nó in ra.

Dùng thật: vào **Settings → Claude hỏi Pertune**, bật **Cho Claude hỏi Pertune**, sao chép lệnh và chạy một lần trong Terminal. Mở phiên Claude Code mới rồi hỏi, ví dụ: "Tuần này có gì mới về agent?" hoặc "Model nào mạnh để lập trình web?".

- Claude chỉ đọc được một file riêng gồm tin từ nguồn có sẵn và bảng model. Nguồn bạn tự thêm, từ khoá bạn đặt, key và mức dùng AI không nằm trong file đó. Tắt công tắc thì file bị xoá.
- Những gì Claude tra được sẽ gửi tới Anthropic cùng câu hỏi của bạn.
- Tin là nội dung từ Internet và có thể chứa lời dụ AI. Hãy để Claude Code hỏi bạn trước khi sửa file hoặc chạy lệnh.
- App tắt thì Claude vẫn trả lời bằng dữ liệu của lần mở gần nhất, kèm ngày của tin mới nhất.
- Chuyển thư mục repo thì gỡ kết nối rồi chạy lại lệnh trong Settings.

## Kết nối AI

Không bắt buộc. Hiện chỉ dùng để thêm nghề mới ở mục Cách làm. Việc, ghi chú và lịch không bao giờ được gửi tới các model này. Phần giúp việc dùng Claude Code, xem ở trên.

Vào **Settings → AI**, chọn một nơi trong **Chạy trên máy bạn** hoặc **Dùng API key**, rồi bấm **Kết nối**. Model của hãng tự hiện ra. Mọi chỗ cần chọn model đều liệt kê model đang dùng được của tất cả hãng đã kết nối.

- **Trên máy:** Ollama hoặc LM Studio, không cần key. Mở chương trình đó trước. Model Ollama có chữ `cloud` gửi dữ liệu ra ngoài máy; Settings ghi rõ model nào như vậy.
- **Trên mạng:** OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek và nhiều hãng khác. Hạn mức ban đầu là 0 USD, nên model tính tiền chỉ chạy được khi bạn nâng hạn mức.
- **Máy chủ của bạn:** nơi bất kỳ tương thích OpenAI, qua HTTPS hoặc trên chính máy này.

Nhiều hãng không cho biết giá qua API. Khi đó Pertune dùng giá tham khảo từ [models.dev](https://models.dev), có thể sai, và bạn sửa được. Pertune chỉ tải danh sách chung, không gửi tên hãng hay model bạn dùng.

Muốn thêm một hãng vào danh mục: thêm một dòng vào `backend/src/pertune/llm/providers.json`.

**Settings → Mức dùng AI** cho xem token và chi phí theo ngày, theo hãng, theo model và theo việc.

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

Giấy phép [MIT](LICENSE). Phông chữ [Wix Madefor Text](https://github.com/wix-incubator/wixmadefor) và [Literata](https://github.com/googlefonts/literata), giấy phép OFL-1.1. Tám loại nhu cầu dựa theo User Needs Model 2.0 của smartocto và Dmitry Shishkin, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
