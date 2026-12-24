# Design

## Context

`collect` được ra mạng nhưng không được đọc `store`. `store` ngược lại. `api` nối hai bên. Đã thử ngày 2026-12-24 trên máy 16 GB RAM:

| Điều | Kết quả |
|---|---|
| Horizon bản mới nhất, 2.0.0 | Ra đúng hôm nay, vướng luật 14 ngày. Bản trước là 1.0.0, ngày 2026-07-31 |
| Horizon 1.0.0 trong container, không có key AI | Lấy tin được từ RSS, Hacker News, GitHub trong 5 giây, khoảng 81 MB RAM. Chưa tính máy ảo Docker |
| Horizon 1.0.0 khi nguồn lỗi | Chỉ ghi cảnh báo rồi trả danh sách rỗng: không phân biệt được "lỗi" với "không có tin" |
| `feedparser` 6.0.14, không Docker | 18 nguồn: tải 3,1 giây, đọc 1,4 giây, 169 tin trong 7 ngày, tin nào cũng có link |
| Bảng Arena trên Hugging Face | CC BY 4.0, không cần key. Sáu bảng trả lời dưới 0,5 giây. Năm bảng ngày 2026-12-23, bảng tìm kiếm ngày 2026-11-19 |
| Epoch Capabilities Index | CC BY, file CSV 36 KB, không cần key |
| Artificial Analysis | Cần key; gói miễn phí không gồm quyền phân phối lại. Không dùng |

## Goals / Non-Goals

**Goals:** một nguồn hỏng không ảnh hưởng nguồn khác; người mới clone về lấy được tin ngay, không cần cài thêm gì.

**Non-Goals:** engine bên thứ ba, bộ khung cho plugin, trình lập lịch tổng quát.

## Decisions

### 1. Hoãn Horizon, đọc RSS trực tiếp
M2 chỉ cần RSS, Hacker News và bản phát hành GitHub (GitHub có sẵn RSS cho việc này). Horizon đọc RSS cũng bằng `feedparser`. Dùng thẳng thư viện đó thì không cần Docker, thấy lỗi từng nguồn, và mọi kết nối đi qua luật địa chỉ của Pertune.

Cái mất: Reddit, Telegram, và lớp ngăn của container khi đọc nội dung lạ. Bù lại bằng mục 2. Luật cứng số 4 giữ nguyên: sau này dùng engine ngoài thì vẫn phải chạy trong container.

### 2. Tiến trình lấy tin riêng
`api` nhờ `collect` mở một tiến trình con, chỉ đưa danh sách địa chỉ, nhận về JSON. Tiến trình con không nhận đường dẫn dữ liệu hay token phiên, và bị dừng sau 90 giây. Nội dung lạ làm treo hoặc hỏng thì chỉ tiến trình đó chết. Nó vẫn chạy bằng tài khoản của bạn, nên đây không phải lớp ngăn mạnh như container.

### 3. Module `net`
Chuyển phần kiểm tra địa chỉ và kết nối từ `llm` sang `net`, để không viết lại lần hai. Chỉ HTTPS, chỉ IP công khai. Nguồn tin được chuyển hướng tối đa 5 lần, mỗi lần kiểm tra lại từ đầu. `llm` vẫn cấm chuyển hướng. Mỗi nguồn tối đa 15 giây và 8 MB, chạy cùng lúc 12 nguồn.

### 4. Tin
Lưu: tiêu đề, link, nguồn, giờ đăng, đoạn trích tối đa 500 ký tự, nhãn PUBLIC. Bỏ hết HTML. Chỉ nhận link `https` hoặc `http`. Gộp trùng theo link sau khi bỏ phần theo dõi như `utm_`; tin có ở nhiều nguồn thì ghi đủ các nguồn. Lấy tin trong 7 ngày gần nhất, tối đa 30 tin mỗi nguồn mỗi lần. Giữ 90 ngày. Gửi kèm `ETag` để không tải lại thứ chưa đổi.

Giờ đăng ở tương lai thì tính là lúc lấy về. Không có giờ đăng thì dùng lúc lấy về và ghi rõ.

### 5. Nguồn
Nguồn có sẵn nằm trong `collect/sources.json`, thêm một nguồn là thêm một mục. Hacker News lấy bài từ 100 điểm và có từ khoá về AI, qua trang tìm kiếm `hn.algolia.com` vì chỉ cần một yêu cầu. Mỗi nguồn đặt được bộ từ khoá riêng. arXiv không bật sẵn vì có hơn 450 bài mỗi ngày.

Danh sách nguồn bạn tự thêm nói lên sở thích, nên là PRIVATE: không vào nhật ký, và không được xuất ra `public.db` ở M3. Địa chỉ chỉ được gửi tới chính trang đó. App nhắc không dán link RSS riêng có mã bí mật.

### 6. Bảng model
Lấy 10 dòng đầu mỗi bảng, giữ nguyên tên và điểm của nguồn, không tự trộn thành một điểm chung. Bảng cũ hơn 30 ngày thì ghi "có thể đã cũ". Lần tải lỗi thì giữ bảng cũ.

### 7. Pipeline
Hai pipeline khai báo trong code: `news` và `rankings`. Mỗi cái có thời hạn, số nguồn tối đa, nhãn ra và chi phí 0. Một pipeline không chạy hai lần cùng lúc. Giữ nhật ký 50 lần gần nhất. App tắt giữa chừng thì lần chạy đó ghi là bị ngắt.

### 8. Thư viện
| Thư viện | Bản | Ngày | Giấy phép | Để làm gì |
|---|---|---|---|---|
| feedparser | 6.0.14 | 2026-07-30 | BSD-2-Clause | Đọc RSS và Atom, kể cả file viết sai chuẩn |
| feedparser-sgmllib | 2.1.0 | 2026-08-02 | PSF-2.0 | Đi kèm `feedparser`. Bản 2.2.0 mới ra 3 ngày nên chưa dùng |

## Risks / Trade-offs

- [Nguồn đổi địa chỉ hoặc chặn] → Lỗi hiện ngay ở nguồn đó. Anthropic hiện không có RSS ở địa chỉ thường dùng, nên không có sẵn.
- [Nội dung lạ chứa lời dụ AI] → M2 không có AI nào đọc tin. Tin chỉ hiện dạng chữ thường.
- [Trang web biết bạn đọc nguồn nào] → Không tránh được khi lấy tin. Settings nói rõ.
- [Tin không phải về AI lọt vào] → Bộ từ khoá theo nguồn; chọn lọc thật sự là việc của M4.

## Migration Plan

Thêm một bước nâng cấp CSDL, có sao lưu. Chuyển mã sang `net` không đổi hành vi của cổng LLM; toàn bộ test hiện có của cổng phải đạt mà không sửa kỳ vọng.
