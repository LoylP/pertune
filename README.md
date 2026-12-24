# Pertune

**Your personal agentic AI, tuned to you.** It runs on your own machine; your data stays there.

Pertune biến những gì đang xảy ra trong AI thành quyết định và hành động cho riêng bạn, trong khoảng 5 phút mỗi ngày.

> Trạng thái: mới có bộ khung (M0), chưa có tính năng. Xem [lộ trình](docs/PRODUCT.md#lộ-trình).

## Chạy thử

Cần có sẵn: [uv](https://docs.astral.sh/uv/) 0.13 trở lên, [Node.js](https://nodejs.org/) 26 trở lên, `git` và `make`. Dùng được trên macOS và Linux.

```sh
make app
```

Lần đầu mất thêm thời gian để tải thư viện. Sau đó trình duyệt mở http://127.0.0.1:4747. Bấm Ctrl+C trong Terminal để dừng.

Cổng 4747 đang bận thì chọn cổng khác: `PERTUNE_PORT=4800 make app`.

Terminal cũng in một link mở app dùng một lần, phòng khi trình duyệt không tự mở hoặc bạn muốn dùng trình duyệt khác.

Dữ liệu nằm ngoài repo: `~/Library/Application Support/pertune/` trên macOS, `~/.local/share/pertune/` trên Linux. Chỉ tài khoản của bạn trên máy đọc được.

## Kiểm tra

```sh
make check
```

Lệnh này chạy mọi kiểm tra, giống hệt trên GitHub. Lần đầu nó tải thêm một bản Chromium để thử app.

## Tài liệu

- [Sản phẩm](docs/PRODUCT.md): làm gì, không làm gì
- [Kiến trúc](docs/ARCHITECTURE.md): các phần và ranh giới dữ liệu
- [Trạng thái](docs/STATE.md): đang ở đâu, việc kế tiếp

Giấy phép [MIT](LICENSE).
