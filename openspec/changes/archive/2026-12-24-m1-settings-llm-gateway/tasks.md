# Tasks

Người dùng yêu cầu làm liền cả ba phần, nên gộp thành một PR.

## 1. A: Nơi lưu và phiên

- [x] 1.1 Ghi hai quyết định vào `docs/decisions/` (module `labels`, chưa dùng shadcn/ui) và sửa `docs/ARCHITECTURE.md` cho khớp; hai tài liệu không còn mâu thuẫn
- [x] 1.2 Tạo module `labels` và luật ranh giới của nó; test chèn vi phạm đạt
- [x] 1.3 Viết thư mục dữ liệu, CSDL, quyền file; test quyền 0700 và 0600, test siết lại quyền bị nới đều đạt
- [x] 1.4 Viết nâng cấp cấu trúc có sao lưu; test nâng cấp lỗi giữa chừng và CSDL mới hơn app đều đạt
- [x] 1.5 Viết mã mở app và token phiên, bảo vệ mọi API mặc định; test duyệt mọi API không có token, test dùng lại mã đều đạt
- [x] 1.6 Làm khung trang Settings, trang hết phiên, sửa câu chữ trang đầu, trạng thái mã hoá ổ đĩa; Playwright mở từ địa chỉ có mã, vào Settings bằng bàn phím, và thử trình duyệt chưa có phiên
- [x] 1.7 Chạy `make check`, mở app thử tay, viết lại `docs/STATE.md`, đưa tối đa 5 bước tự kiểm tra

## 2. B: Cổng LLM với Ollama

- [x] 2.1 Viết kết nối ra ngoài an toàn; test IP nội bộ, tên miền đổi địa chỉ, chuyển hướng, phản hồi quá lớn, quá thời gian đều đạt
- [x] 2.2 Viết luật nhãn; test phủ hết bảng nhãn và nơi gửi trong design.md, xác nhận không có kết nối nào khi bị từ chối
- [x] 2.3 Viết công tắc tắt AI và nhật ký không nội dung; test tìm câu hỏi, câu trả lời trong CSDL và không thấy
- [x] 2.4 Thêm Ollama: danh sách model, nhận biết model trên mây, thử model; test bằng máy chủ giả, rồi thử thật với Ollama trên máy này
- [x] 2.5 Làm Settings cho Ollama, model mặc định, công tắc, nhật ký; Playwright đi hết luồng với máy chủ giả
- [x] 2.6 Chạy `make check`, mở app thử tay, viết lại `docs/STATE.md`, đưa tối đa 5 bước tự kiểm tra

## 3. C: Key, hãng trên mạng và hạn mức

- [x] 3.1 Thêm `keyring`, kiểm tra giấy phép các gói đi kèm, chỉ nhận Keychain và Secret Service, thêm luật chỉ `llm` được import; test bằng kho khoá giả và test từ chối kho khoá lạ đều đạt
- [x] 3.2 Viết lưu, thay, xoá key và gắn key với địa chỉ; test gửi một key giả qua mọi luồng, kể cả luồng lỗi, rồi tìm nó trong CSDL, nhật ký, phản hồi API, Terminal và không thấy
- [x] 3.3 Viết hạn mức: giữ chỗ, chốt, giá, sang tháng; test hai lời gọi cùng lúc, mất kết nối sau khi gửi, không rõ giá đều đạt
- [x] 3.4 Thêm Gemini, OpenRouter và địa chỉ tuỳ chỉnh; test bằng máy chủ giả cho key sai, bị giới hạn, hãng lỗi, và nội dung yêu cầu TOPIC tới OpenRouter
- [x] 3.5 Làm Settings cho key, hãng, giá, hạn mức; Playwright đi hết luồng với máy chủ giả, xác nhận key không còn trong trang sau khi lưu
- [x] 3.6 Cập nhật README: thêm hãng, giới hạn của Keychain, khuyên dùng key riêng; làm theo đúng README trên bản sao mới
- [x] 3.7 Chạy `make check`, mở app thử tay, thử Keychain thật bằng một key giả rồi xoá, viết lại `docs/STATE.md`
- [x] 3.8 Chuyển việc thử Gemini và OpenRouter bằng key thật sang change `flexible-ai-providers` (mục 5.1); chưa thử trong M1

## 4. D: Theo dõi mức dùng

Người dùng yêu cầu thêm ngày 2026-12-24, xem `docs/decisions/0003-it-phu-thuoc-llm.md`.

- [x] 4.1 Ghi việc của mỗi lời gọi và tách lời gọi bị chặn; test cộng tổng và test nâng cấp từ CSDL cũ đều đạt
- [x] 4.2 Làm trang Mức dùng AI, chuyển nhật ký sang đó; Playwright gọi model rồi thấy token và chi phí trên trang
- [x] 4.3 Tự hiện danh sách model sau khi thêm địa chỉ hoặc lưu key; Playwright xác nhận không cần bấm thêm, và key sai thì không hiện danh sách

## Workflow follow-up

- Người dùng merge PR cuối, rồi chạy `/openspec-archive-change`.
