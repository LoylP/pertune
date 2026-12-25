# Proposal

## Why

Người dùng muốn ghi điều đang vướng bằng lời thường ngày, rồi có việc, có giờ làm, và theo đến khi xong. App hiện chỉ đọc tin. Bản mẫu 3 đã được duyệt ngày 2026-12-25. M5 làm phần lõi, chạy đủ khi không có AI.

## What Changes

- **Năm màn hình:** Hôm nay, Việc, Lịch, Ghi chú, Bản tin. Settings nằm riêng. Giao diện theo bản mẫu 3.
- **Ô ghi nhanh** mở bằng ⌘K, Ctrl+K hoặc nút, ở mọi màn hình. Quy tắc đọc ngày, hạn, thời lượng, người, mức gấp. Không dùng AI.
- **Ghi chú:** giữ nguyên lời gốc. Bấm vào từng câu để biến nó thành việc.
- **Xếp lịch bằng quy tắc:** đề xuất giờ, nói vì sao, báo quá tải, kéo thả, dời bằng phím mũi tên hoặc form.
- **Hoàn tác** mọi thay đổi về việc, ghi chú, lịch. **Sao lưu** mỗi ngày.
- **Bản tin:** vẫn chọn tối đa 25 tin bằng quy tắc, thêm nút Thành việc. Lĩnh vực chuyển vào mục Cách làm.
- **BREAKING:** bỏ khỏi giao diện Tin mới, Kho, màn làm quen, box ảnh và màu theo loại tin. Dữ liệu cũ còn đủ từng dòng, xem ở Settings → Dữ liệu cũ.
- **BREAKING:** gỡ skill dựng trang trong khung chat AI, theo quyết định 0008.
- **BREAKING:** gỡ phần AI tự viết thẻ, gom câu chuyện, chấm model và tự cập nhật lĩnh vực. Từ M5 không có lời gọi AI nào tự chạy.

Không làm trong change này: gọi Claude Code, tách ghi chú bằng AI, ghép tin với việc, tìm hướng giải quyết (đều ở M6); Google Calendar, ICS, nhắc giờ khi app tắt, đồng bộ nhiều máy, giao thẳng cho Orca.

## Capabilities

### New Capabilities
- `quick-capture`: ô ghi nhanh và quy tắc đọc ngày giờ tiếng Việt.
- `tasks`: việc, trạng thái, không gian, việc con, hoàn tác.
- `notes`: ghi chú giữ nguyên lời gốc, tách bằng tay.
- `scheduling`: đề xuất giờ, quá tải, lịch tuần, giờ cố định.
- `old-data`: xem lại dữ liệu của bản đọc tin.

### Modified Capabilities
- `app-runtime`: trang đầu; mất kết nối không làm mất chữ đang gõ.
- `app-pages`: bỏ Tin mới và Kho; Model mạnh và Mức dùng AI vào Settings.
- `interface-design`: menu, Settings, khối đề xuất.
- `daily-cards`, `news-detail`: chuyển vào Bản tin.
- `onboarding`: không còn màn làm quen bắt buộc.
- `fields`: thành mục Cách làm, không tự cập nhật.
- `bilingual`: một ngôn ngữ mỗi lần, bỏ cặp ngôn ngữ.
- `local-data`: sao lưu hằng ngày.
- `module-boundaries`: luật cho `capture`, `plan`, `tasks`; bỏ luật của phần viết thẻ.
- `card-writing`, `stories`, `chat-skill`: bỏ hẳn mọi yêu cầu. OpenSpec không nhận một spec rỗng, nên ba thư mục spec được xoá ở bước lưu trữ.

## Impact

`web` gần như viết lại phần màn hình. Backend thêm `capture`, `plan`, `tasks`, một migration chỉ thêm bảng, và các đường `/api` mới. Gỡ `skills/`, `make skill`, `cards/write`, `api/writing.py`, `api/skill.py`. Thay phông Be Vietnam Pro bằng Wix Madefor Text và Literata. Không thêm thư viện lịch, xem `design.md`.
