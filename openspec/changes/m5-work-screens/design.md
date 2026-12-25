# Design

Bản mẫu 3 là chuẩn cho bố cục, màu, chữ và lời trên nút. Khác bản mẫu ở đâu thì ghi vào đây.

## Thư viện
| Tên | Bản | Phát hành | Giấy phép | Vì sao |
|---|---|---|---|---|
| `@fontsource-variable/wix-madefor-text` | 5.3.1 | 2026-12-06 | OFL-1.1 | Chữ giao diện, đủ dấu tiếng Việt. Người dùng đã duyệt |
| `@fontsource-variable/literata` | 5.3.1 | 2026-12-06 | OFL-1.1 | Chỉ cho lời người dùng ghi. Người dùng đã duyệt |

Gỡ `@fontsource/be-vietnam-pro`.

**Không dùng FullCalendar, khác quyết định 0007.** Lịch tự viết trong bản mẫu đã kéo thả bằng chuột và cảm ứng, dời bằng phím mũi tên, đọc được bằng trình đọc màn hình, và qua kiểm tra WCAG tự động ở hai cỡ màn hình. FullCalendar 7.1.5 không dời khối bằng phím được, cần thêm `temporal-polyfill`, và nặng thêm khoảng 80 KB. Phần tự viết nằm gọn trong `web/src/calendar/`. Duyệt change này là duyệt đổi điểm đó.

## Dữ liệu
Migration 10 chỉ thêm bảng, không sửa bảng cũ. Có sao lưu trước như mọi lần nâng cấp.

| Bảng | Giữ gì |
|---|---|
| `spaces` | Công việc, Học, Cá nhân và không gian tự thêm |
| `notes` | Lời gốc nguyên văn, thời điểm |
| `tasks` | Tiêu đề, trạng thái, không gian, dự án, việc cha, ngày định làm, hạn, thời lượng, mức gấp, người, chờ ai, hỏi lại ngày nào, ghi chú và vị trí câu gốc, link bài |
| `blocks` | Việc, ngày, giờ địa phương, độ dài, đề xuất hay đã nhận, mã lý do kèm số liệu |
| `fixed_blocks` | Giờ cố định lặp theo tuần, ngày ngoại lệ |
| `changes` | Giá trị trước và sau của mỗi hành động, để hoàn tác |
| `drafts` | Chữ đang gõ trong ô ghi nhanh |

Mọi bảng trên là PRIVATE. `public.db` chỉ dựng từ danh sách cột được phép nên không thấy chúng; thêm test chứng minh.

## Module
- `capture`: hàm thuần, nhận câu và thời điểm hiện tại, trả các đoạn đã hiểu kèm vị trí. Không mạng, không CSDL.
- `plan`: hàm thuần, nhận việc, khối và giờ làm, trả khối đề xuất và phần thiếu. Không mạng, không CSDL.
- `tasks`: luật về việc và ghi chú. `store/tasks.py` giữ SQL.
- `api/tasks.py`, `api/schedule.py`, `api/notes.py` nối chúng lại.

Quy tắc chạy ở backend, không viết lần hai bằng TypeScript. Trình duyệt chờ khoảng 80 ms sau phím cuối rồi hỏi; Enter luôn gửi câu gốc để backend đọc lại, nên không bao giờ tạo việc từ kết quả cũ.

## Hoàn tác
Một hành động là một giao dịch, ghi cả thay đổi lẫn giá trị cũ. Hoàn tác bị từ chối khi mục đó đã bị sửa tiếp. Giữ 200 hành động gần nhất.

## Mất kết nối
`web/src/App.tsx` hiện gỡ cả trang khi mất kết nối trong chốc lát. Đổi thành giữ trang, hiện một dòng báo, khoá nút gửi. Làm việc này đầu tiên.

## Phần bỏ đi
- Code của trang cũ xoá hẳn, xem lại được bằng git. Bảng dữ liệu cũ giữ nguyên.
- Việc cũ trong nhật ký AI vẫn phải đọc được tên, nên không xoá giá trị nào của `Purpose`.
- `collect/sources.json` phải còn nguồn. Danh sách rỗng khiến app xoá nguồn và tin cũ lúc mở.
- Pipeline tải trang và ảnh của bài dừng lại, vì chỉ phục vụ box ảnh và AI viết thẻ. Ảnh đã tải vẫn còn trong Dữ liệu cũ.
- Địa chỉ trang cũ dẫn tới trang mới tương ứng.
- MCP server giữ nguyên hai công cụ.

## Rủi ro
| Rủi ro | Cách xử lý |
|---|---|
| Mất dữ liệu cũ | Test đếm từng bảng trước và sau nâng cấp, trên bản sao CSDL hư cấu đủ 9 migration |
| Đọc sai ngày | Bảng câu thử theo quy ước trong PRODUCT, thử cả cuối tháng, cuối năm, đúng thứ đang nhắc |
| Bộ gõ tiếng Việt | Bỏ qua phím khi `isComposing` hoặc mã 229. Người dùng thử bằng bộ gõ thật trước khi merge |
| Đổi nhiều trong một PR | Mỗi nhóm việc là một commit chạy được, `make check` xanh ở từng nhóm |
| Test cũ gắn với trang cũ | Test của phần bỏ đi thì bỏ cùng phần đó và nêu trong PR. Không nới test của phần còn lại |

`e2e/cards.spec.ts:8` đang trượt trên máy vì chờ ảnh của tin. Box ảnh bị bỏ nên bài này được thay bằng bài thử Bản tin, không phải nới cho đạt.
