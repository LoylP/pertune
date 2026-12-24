# Proposal

## Why

Pertune chưa có gì để đọc. M2 lấy tin gốc từ nhiều nguồn và bảng model mạnh theo từng loại việc, hoàn toàn không dùng AI. Đây là nền cho thẻ ở M4.

## What Changes

Bạn sẽ thấy:
- Trang **Tin mới**: tin gốc theo ngày, kèm nguồn, giờ đăng, đoạn trích ngắn và link. Lọc theo nguồn, tìm theo chữ.
- Trang **Model mạnh**: 10 model đứng đầu cho từng loại việc (hỏi đáp, lập trình web, agent, đọc ảnh, tìm kiếm, đọc tài liệu) và năng lực chung. Mỗi bảng ghi nguồn và ngày.
- **Settings → Nguồn tin**: khoảng 16 nguồn có sẵn, bật tắt từng nguồn. **Thêm nguồn** bằng cách dán địa chỉ trang web, RSS hoặc repo GitHub; app tự tìm RSS và cho xem trước.
- **Settings → Pipeline**: mỗi pipeline làm gì, dùng gì, lần chạy cuối, chi phí, lỗi của từng nguồn. Bật, tắt, chạy lại.
- App tự lấy tin khi mở nếu lần trước đã quá 6 giờ, rồi mỗi 6 giờ khi còn mở. Bảng model cập nhật mỗi ngày.

**Đổi so với kế hoạch cũ, cần bạn duyệt: M2 không dùng Horizon và không cần Docker.** Tôi đã chạy thử cả hai cách, xem `design.md`. Horizon để lại cho lúc cần Reddit hoặc Telegram.

Không làm trong M2:
- Dùng AI, tóm tắt, dịch, chấm điểm, chọn 5 thẻ, gom câu chuyện (M4).
- Lấy toàn văn bài báo, ảnh; nguồn cần đăng nhập hoặc trả tiền.
- Reddit, Telegram, X. Chạy ngầm khi app đã tắt.
- Tự khớp tên model trên bảng xếp hạng với model bạn đã kết nối: tên hai bên không giống nhau, đoán dễ sai.

## Capabilities

### New Capabilities
- `news-collection`: nguồn tin, cách lấy, gộp trùng, lưu và đọc tin.
- `model-rankings`: bảng model mạnh theo loại việc.
- `pipelines`: chạy, lịch, bật tắt, nhật ký và lỗi.

### Modified Capabilities
- `module-boundaries`: thêm module `net` giữ luật kết nối ra Internet, dùng chung cho `llm` và `collect`.
- `app-runtime`: trang đầu dẫn tới Tin mới và Model mạnh.

## Impact

- Thư viện mới: `feedparser` 6.0.14, kéo theo `feedparser-sgmllib`. Xem bảng trong `design.md`.
- Kết nối mới ra ngoài: địa chỉ của các nguồn đang bật, Hacker News, Hugging Face (bảng Arena), Epoch AI. Không gửi key hay thông tin về bạn. Mỗi trang vẫn thấy địa chỉ mạng của máy bạn, như khi mở bằng trình duyệt.
- Đổi cấu trúc CSDL một bước, có sao lưu trước.
- `docs/ARCHITECTURE.md` và một quyết định mới 0004 ghi lý do hoãn Horizon.
