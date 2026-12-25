# Design

Bản mẫu bấm được đã gửi trong chat. Số và link trong ba lĩnh vực có sẵn lấy từ nguồn thật ngày 2026-12-24.

## Hai cách dùng
| | App trên máy | Skill trong khung chat |
|---|---|---|
| AI | API key hoặc model tự chạy | Tài khoản Claude, ChatGPT, Gemini của người dùng |
| Tin tự về | Có, theo lịch | Khi người dùng nhờ, hoặc theo lịch của hãng nếu có |
| Giao diện | `web/` | Cùng `web/`, không vẽ lại |
| Lĩnh vực, Tin mới, Model mạnh, Kho | Có | Có |
| Lưu dấu theo dõi | Trên máy | Chỉ trong lần mở trang, trừ khi nơi đăng cho lưu |
| Mức dùng AI, Settings về AI và nguồn tin | Có | Ẩn, vì hãng AI lo phần này |
| Sở thích | Ở lại máy | Người dùng nói gì thì hãng AI biết điều đó |

App không gửi gì sang khung chat. Skill không đọc được dữ liệu của app. Luật "PRIVATE không rời máy" áp dụng cho app; trang trong khung chat nói rõ dữ liệu nằm ở hãng AI.

## Bỏ tài khoản Claude khỏi app
- Gỡ `llm/claude_code.py`, dòng `claude-code` trong danh mục hãng và phần chọn trong Settings. Quyết định 0006 thay quyết định 0005.
- MCP Sampling vẫn không dùng: đặc tả đã ngừng khuyến khích, và nó chỉ chạy khi người dùng đang mở Claude.
- Người dùng mở Claude rồi nhờ Claude làm thì đó là cách dùng bình thường của Claude, không có app nào đứng giữa. Đây là cách hiểu của Pertune, không phải lời xác nhận của Anthropic.

## Skill
```
skills/pertune/
  SKILL.md             các bước, dưới 60 dòng
  references/data.md   khuôn dữ liệu và luật viết
  references/hosts.md  cách đăng ở từng nơi
  scripts/build.py     kiểm tra dữ liệu rồi ghép vào trang, chỉ dùng thư viện chuẩn
  assets/page.html     trang đã dựng từ web/
```
- **AI chỉ điền dữ liệu, không viết giao diện.** Vì vậy trang luôn đúng thiết kế, ít token, và model yếu hơn cũng làm được.
- **Giao diện là chính `web/`, đóng thành một file.** Chỉ thay hai chỗ: nơi trả lời các lời gọi `/api` (đọc dữ liệu nằm trong trang) và nơi giữ địa chỉ trang (trong bộ nhớ, vì khung chat không có địa chỉ riêng). Hai chỗ này thành module riêng trong `web/`; không sao chép component hay style nào.
- Trang mới hoặc sửa giao diện trong `web/` tự có trong skill ở lần đóng gói sau.
- Kiểm tra chung mở app và trang skill với cùng dữ liệu, so từng điểm ảnh ở mọi trang chung, và báo lỗi khi khác.
- SKILL.md cấm AI vẽ lại, rút gọn hoặc làm một trang tương tự. Không đăng được nguyên file thì đưa file cho người dùng.
- Một file, không gọi mạng, không chứa key. Khung chat không tải ảnh ngoài, nên ô tin dùng ô số có sẵn của app thay ảnh bài báo.
- Theo chuẩn mở Agent Skills. `make skill` tạo file ZIP; app cũng cho tải file này ở Settings.

**Nơi chạy, theo trang trợ giúp của các hãng ngày 2026-12-24:**
| Nơi | Cài skill | Đăng trang |
|---|---|---|
| Claude web, desktop | Tải ZIP lên, cần bật chạy code | Artifact, riêng tư lúc đầu |
| ChatGPT | Skill cho Business, Enterprise, Edu. Gói khác: gửi thẳng file ZIP vào khung chat | Sites, từ gói Plus |
| Gemini | Tải ZIP lên, từ 18 tuổi | Canvas |

Chưa hãng nào viết rõ là đăng được một file HTML làm sẵn. **Phải thử thật ở từng nơi.** Nơi nào không đăng được thì người dùng vẫn nhận được file để mở bằng trình duyệt.

**Đã thử giao diện 2026-12-25:** `make skill` đóng `web/` thành một file 790 KB, phần lớn là phông chữ. So với app cùng dữ liệu ở 9 trang, cỡ máy tính và điện thoại: giống từng điểm ảnh, không kết nối ra ngoài. Chỗ chỉ một bên có (thêm lĩnh vực, "dùng được qua hãng nào", tuần này, câu chuyện) được đánh dấu `data-only` và bỏ ra khi so.

**Đã thử AI điền dữ liệu 2026-12-25** với skill thật: Sonnet dựng cho nghề kế toán, 8 tin, 4 bài toán, 3 bảng model.
- 169 giây, khoảng 148.000 token. Bộ kiểm tra từ chối một lần vì tiêu đề dài 62 ký tự, lần hai đạt.
- Tin dẫn bài gốc, không còn dẫn trang điểm tin như lần thử bản nháp.
- Chỗ yếu: một tin là thông cáo báo chí, một số đo của chính bên bán (trang ghi rõ như vậy), không có nguồn nào về kế toán Việt Nam.
- Thử bằng một agent trên máy. **Chưa thử** tải skill lên Claude, ChatGPT, Gemini và đăng trang ở đó.

## Lĩnh vực
Một khuôn cho mọi lĩnh vực: `field → problem → solution → step, tool, skill, evidence`.

**Có sẵn:** ba file JSON công khai trong repo, song ngữ, có link và ngày. Repo không ghi người dùng theo lĩnh vực nào.

**Tự thêm hoặc cập nhật, bốn bước:**
1. App soạn các câu tìm, người dùng sửa và bấm gửi. Lần cập nhật sau dùng lại đúng câu đã duyệt; đổi câu thì hỏi lại.
2. Tìm ở arXiv, GitHub, Hacker News, không cần key. Người dùng dán thêm link được.
3. Pertune tự tải trang qua `net`, tối đa 25 trang.
4. AI không công cụ viết theo khuôn, chỉ từ các trang đó.

**Kiểm tra trước khi hiện:** mọi link phải nằm trong trang đã tải, mọi số phải có trong đúng trang được dẫn, bài toán không có nguồn thì không được xếp Làm được ngay.

**Mức bằng chứng:** nghiên cứu độc lập, chỉ một dự án, số của hãng bán, chưa thấy số đo. Nguồn cùng tên miền với công cụ luôn là số của hãng bán, dù AI ghi khác.

**Nhập từ khung chat:** app nhận file dữ liệu của skill, coi là nội dung lạ, chạy cùng bộ kiểm tra khuôn và link, và ghi rõ là làm ở nơi khác. Ba lĩnh vực có sẵn cũng dùng khuôn này.

**Model:** bài toán chỉ khai loại năng lực cần. Tên model lấy từ bảng Model mạnh, nên tự đổi theo bảng và AI không bịa được.

**Công cụ:** ghi rõ trả phí hay mã nguồn mở. Không có link giới thiệu ăn hoa hồng.

## Dữ liệu và quyền riêng tư
- Lĩnh vực đang theo là PRIVATE. Câu tìm thành TOPIC chỉ khi người dùng bấm gửi. Trang tải về là PUBLIC, nhưng cả nhóm trang nói lên lĩnh vực, nên khi gửi cho AI viết nó mang nhãn TOPIC.
- Không gửi vai trò, mục tiêu, lịch sử đọc. Không vào `public.db`.
- Dùng `fields` làm module riêng, không import hồ sơ hay xếp hạng.

## Song ngữ
- AI trả hai ngôn ngữ trong cùng một lượt cho tiêu đề, mô tả, giá trị và ba ý. Phần thứ hai hỏng thì bỏ riêng phần đó.
- Ngôn ngữ thứ hai nằm ngay dưới, nhỏ và nhạt hơn. Công tắc VI, VI + EN, EN ở đầu trang.
- Nút và menu nằm trong một file chữ Việt và Anh, có test đủ hai bên. Cặp khác hai thứ tiếng này thì menu dùng tiếng Anh.
- Cặp ngôn ngữ là cài đặt hiển thị, được gửi cho AI. Tin cũ giữ nguyên ngôn ngữ đã viết.

## Token
| Việc | Mỗi lần | Nguồn số |
|---|---|---|
| Bản tin 40 bài | 156.000 mỗi ngày | đã đo với Sonnet |
| Ngôn ngữ thứ hai | thêm 40.000 mỗi ngày | ước tính |
| Chấm 20 bài, hai ngôn ngữ | 21.800, đạt 11 trên 20 | đã đo với `qwen3-vl:4b-instruct` |
| Một lĩnh vực, model trên máy | 8.300 với phần đọc rút gọn | đã đo với `qwen3-vl:4b-instruct` |
| Một lĩnh vực, model qua API key | 60.000 đến 80.000, tối đa mỗi tuần một lần | ước tính |
| Dựng trang trong khung chat, 8 tin | 148.000 | đã đo với Sonnet |

Mỗi việc có công tắc riêng. Các số ước tính chưa đo được vì chưa có API key thật để thử.

## Không có AI
Ba lĩnh vực có sẵn vẫn đọc được đủ. Thêm lĩnh vực thì cần AI, app nói rõ. Tìm trong khung chat AI thường ra nhiều nguồn hơn, vì có công cụ tìm kiếm của hãng.
