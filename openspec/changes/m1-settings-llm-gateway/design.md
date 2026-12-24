# Design

## Context

M0 có khung app và luật ranh giới. Ràng buộc chính: `llm` không được import `store`, và `store` không được ra mạng. Vì vậy `llm` không tự đọc cấu hình hay hạn mức từ CSDL.

Đã kiểm tra ngày 2026-12-24:

| Điều | Kết quả | Nguồn |
|---|---|---|
| Gemini, OpenRouter, Ollama | Đều có API kiểu OpenAI, gồm danh sách model | Tài liệu từng hãng |
| Danh sách model OpenRouter | Tải được không cần key, nên không dùng để kiểm tra key. `GET /api/v1/key` không có key trả 401 | Gọi thử |
| Giá | OpenRouter trả giá từng model và `usage.cost`. Chưa thấy Gemini cung cấp giá qua API | Gọi thử, tài liệu |
| Gói Gemini | Không tìm thấy cách biết key miễn phí hay trả tiền qua API | Tài liệu |
| Ollama | Có model chạy trên mây dù gọi qua 127.0.0.1. Chương trình Ollama 0.40.25 có trường `remote_host`, `remote_model`; model trên máy không có trường này | Tài liệu, đọc chương trình, gọi thử model trên máy |
| Keychain | `keyring` chọn đúng Keychain trên máy này | Chạy thử, chưa ghi key |

## Goals / Non-Goals

**Goals:**
- Luật nhãn, hạn mức và key nằm ở đúng một chỗ, thử được mà không cần mạng.
- Bốn loại hãng dùng chung một đường gọi.

**Non-Goals:**
- Streaming, tool, kết quả theo schema, tự thử lại, gọi nhiều model.
- Chống phần mềm độc hại đã chạy dưới tài khoản của người dùng.

## Decisions

### 1. `api` nối, `llm` quyết định
`api` đọc cấu hình từ `store` rồi đưa cho `llm`, kèm một đối tượng sổ chi tiêu có ba việc: giữ chỗ, chốt, ghi nhật ký. `llm` định nghĩa khuôn của đối tượng đó, không biết phía sau là SQLite. Thứ tự trong cổng: công tắc → nhãn → giá và giữ chỗ → lấy key → kết nối → chốt → nhật ký.

### 2. Module `labels`
Nhãn được dùng ở cả phần riêng tư lẫn phần ra mạng, nên cần một module trung lập chỉ có kiểu dữ liệu. Đặt trong `store` hoặc `llm` đều vỡ ranh giới.

### 3. Nơi nhận theo nhãn
| Nơi gửi | PUBLIC | TOPIC | PRIVATE |
|---|---|---|---|
| OpenRouter | Được | Được, kèm `zdr` và `deny` | Không |
| Ollama, đã xác nhận trên máy | Được | Được | Không |
| Ollama trên mây hoặc không xác nhận được | Được | Không | Không |
| Gemini, mọi gói | Được | Không | Không |
| Địa chỉ tuỳ chỉnh, kể cả 127.0.0.1 | Được | Không | Không |

Gemini trả tiền cũng chỉ nhận PUBLIC vì app không tự xác nhận được gói. Địa chỉ tuỳ chỉnh ở 127.0.0.1 có thể là chương trình chuyển tiếp ra ngoài. OpenRouter luôn gửi `zdr` và `deny` khi có TOPIC. Trước mỗi lời gọi TOPIC, cổng hỏi lại Ollama về model đó.

### 4. Key trong kho khoá qua `keyring`
Chỉ nhận Keychain và Secret Service; loại khác bị từ chối, không cho `keyring` tự chọn. Đã cân nhắc lệnh `security` của macOS: phải đưa key vào tham số lệnh, chương trình khác nhìn thấy được. Key được lưu theo mã hãng kèm địa chỉ, nên đổi địa chỉ là mất key cũ.

Lỗi kiểm tra dữ liệu mặc định của FastAPI nhắc lại nội dung vừa gửi, gồm cả key. Phải thay bằng lỗi không có nội dung.

### 5. Kết nối ra ngoài
Dùng `httpcore`, lớp kết nối bên trong `httpx`. Nó cho phép thay bước phân giải tên miền bằng API công khai, còn `httpx` thì không. App không đọc proxy từ biến môi trường, không theo chuyển hướng, giới hạn thời gian và kích thước phản hồi. App tự phân giải tên miền, kiểm tra mọi IP rồi kết nối đúng IP đã kiểm tra, để tên miền không đổi địa chỉ giữa hai bước. Lỗi của hãng được đổi thành vài loại cố định, không chuyển nguyên văn.

### 6. Token phiên
Trình duyệt mở địa chỉ có mã dùng một lần ở phần sau dấu `#`, phần này không được gửi lên máy chủ. Trang đổi mã lấy token, lưu trong `localStorage`, gửi kèm mỗi yêu cầu bằng header riêng.

Không dùng cookie: cookie của 127.0.0.1 được gửi chung cho mọi cổng, nên app khác trên máy cũng nhận được. Token mất hiệu lực khi app khởi động lại; lần mở mới cập nhật cho cả tab cũ. Terminal cũng in địa chỉ kèm mã, phòng khi trình duyệt không tự mở.

### 7. SQLite bằng thư viện có sẵn
Dùng `sqlite3` và các bước nâng cấp đánh số, lưu số bước trong `user_version`. Đã cân nhắc SQLAlchemy và Alembic: quá nặng cho vài bảng. Tiền lưu bằng số nguyên phần triệu USD, làm tròn lên. Thư mục dữ liệu đổi được bằng `PERTUNE_DATA_DIR`, dùng cho test.

### 8. Chi phí tối đa
Token đầu vào tính bằng số byte của nội dung cộng phần khung, luôn cao hơn hoặc bằng thực tế với các bộ tách từ thông dụng. Token đầu ra bị giới hạn trong yêu cầu. Kết quả cao hơn thật, nhưng sau lời gọi sẽ chốt lại theo số thật.

OpenRouter có thể chọn nhà cung cấp đắt hơn giá niêm yết, nên mỗi yêu cầu kèm `provider.max_price`. Model tăng giá theo độ dài hoặc theo giờ thì tính theo mức cao nhất. Model có phí theo lần gọi hoặc giá -1 thì coi là không rõ giá.

### 9. Chưa dùng shadcn/ui
Settings chỉ cần ô nhập, danh sách, nút và hộp xác nhận, HTML có sẵn đủ và hỗ trợ bàn phím tốt. Một số phần của Radix, nền của shadcn/ui, chèn style lúc chạy, có thể vướng CSP hiện tại. Xem lại ở M4. Chuyển trang bằng `#/settings`, tự viết vài dòng, chưa cần thư viện.

### 10. Thư viện
| Thư viện | Bản | Ngày | Giấy phép | Để làm gì |
|---|---|---|---|---|
| keyring | 25.7.0 | 2025-11-16 | MIT | Đọc, ghi Keychain và Secret Service |
| httpcore | 1.0.9 | có sẵn trong httpx | BSD-3-Clause | Gọi hãng AI. Thay cho `httpx` trong bảng lúc duyệt; `httpx` vẫn chỉ dùng trong test |

Gói đi kèm của `keyring`: `jaraco.classes`, `jaraco.functools`, `jaraco.context`; trên Linux thêm `SecretStorage`, `jeepney`. `SecretStorage` kéo theo `cryptography`, `cffi`, `pycparser`. Đã kiểm tra: tất cả là MIT, BSD hoặc Apache-2.0. `certifi`, đi kèm `httpcore`, là MPL-2.0, dùng nguyên bản nên không ảnh hưởng giấy phép của Pertune. Giao diện không thêm thư viện.

## Risks / Trade-offs

- [Theo tài liệu `keyring`, script khác chạy bằng cùng bản Python đọc được key mà macOS không hỏi] → Nói rõ trong Settings và README. Khuyên dùng key riêng cho Pertune, có hạn mức đặt ở phía hãng.
- [Cập nhật Python có thể làm macOS hỏi lại quyền đọc key] → Settings giải thích khi không đọc được key.
- [`remote_host` của Ollama chưa thử được với model trên mây thật] → Không xác nhận được thì coi là trên mạng.
- [Nhãn do code gắn, gắn sai thì cổng không biết] → Thiếu nhãn là PRIVATE. Từ M2, nhãn được gắn ngay lúc thu thập.
- [Hạn mức của Pertune không tính tiền do app khác dùng chung key] → Khuyên dùng key riêng.
- [Tôi không thử được Gemini và OpenRouter với key đúng] → Đã thử key giả với máy chủ thật: cả hai báo key sai đúng loại. Phần còn lại dùng máy chủ giả, rồi bạn thử theo hướng dẫn trước khi đóng M1.

## Migration Plan

M0 chưa có dữ liệu, nên không cần chuyển đổi. Ban đầu chia ba PR; người dùng yêu cầu làm liền nên gộp thành một. Quay lại bản M0 thì thư mục dữ liệu nằm yên, không ảnh hưởng.
