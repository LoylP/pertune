# Proposal

## Why

Từ M4, Pertune cần AI để viết thẻ. Trước đó phải có chỗ để bạn chọn hãng, nhập key an toàn, đặt hạn mức tiền, và một cổng duy nhất chặn dữ liệu riêng tư trước khi nó rời máy. Làm cổng trước khi có dữ liệu thật thì luật có hiệu lực ngay từ lời gọi đầu tiên.

## What Changes

Bạn sẽ thấy:
- Trang **Settings**: thêm Gemini, OpenRouter, Ollama hoặc một URL tuỳ chỉnh. Nhập key, kiểm tra kết nối, tải danh sách model, chọn model mặc định.
- Nút **Thử model**: gửi một câu mẫu công khai, hiện câu trả lời và chi phí.
- **Hạn mức tháng**: mặc định 0 USD, nên chỉ dùng được model miễn phí hoặc trên máy cho đến khi bạn tự nâng.
- **Nhật ký gọi AI**: lúc nào, model nào, tốn bao nhiêu. Không có nội dung.
- Trang **Mức dùng AI**: token và chi phí theo tháng, theo model và theo việc.
- Công tắc tắt hết AI. Lời nhắc nếu máy chưa bật mã hoá ổ đĩa.

Bên dưới:
- Key chỉ nằm trong Keychain (macOS) hoặc Secret Service (Linux). App chỉ cho biết đã có key hay chưa, không bao giờ hiện lại key.
- Mỗi đoạn gửi đi phải có nhãn PUBLIC, TOPIC hoặc PRIVATE. Thiếu nhãn thì coi là PRIVATE. PRIVATE bị từ chối với mọi hãng, kể cả Ollama.
- CSDL SQLite đầu tiên, có migration và sao lưu trước khi đổi cấu trúc.
- Token phiên: chỉ trình duyệt được mở từ `make app` mới xem và đổi được Settings.

Không làm trong M1:
- Gán model riêng cho từng việc và model dự phòng. Hiện chưa có việc nào dùng AI, nên chỉ có một model mặc định. Thêm ở M4.
- Kết quả theo schema (M4). Nguồn tin, pipeline (M2). Sở thích (M4). Cho Ollama nhận dữ liệu PRIVATE.
- Nút khôi phục bản sao lưu trong giao diện (M4).

## Capabilities

### New Capabilities
- `session-access`: ai được xem và đổi dữ liệu qua API trên máy.
- `local-data`: nơi lưu, quyền truy cập file, nâng cấp cấu trúc dữ liệu.
- `llm-providers`: khai báo hãng, key, địa chỉ, kiểm tra kết nối, chọn model.
- `llm-gateway`: luật nhãn dữ liệu và nhật ký cho mọi lời gọi AI.
- `spending-limit`: hạn mức tháng và cách tính tiền.

### Modified Capabilities
- `app-runtime`: trang đầu nói đúng phần nào đã có, phần nào chưa, thay cho câu "chưa có tính năng nào".
- `module-boundaries`: chỉ `llm` được chạm kho khoá. Thêm module nhãn dùng chung.

## Impact

- Thư viện mới lúc chạy: `keyring` 25.7.0. `httpcore` 1.0.9, vốn đã có sẵn trong `httpx`, chuyển sang dùng thật. Xem bảng trong `design.md`.
- Đổi so với `docs/ARCHITECTURE.md`: M1 chưa dùng shadcn/ui; thêm module `labels`. Ghi vào `docs/decisions/`.
- Thư mục dữ liệu mới ngoài repo: `~/Library/Application Support/pertune/`.
- Cần bạn tự làm: nhập key Gemini và OpenRouter của bạn vào Settings để thử thật. Đừng gửi key qua chat.
