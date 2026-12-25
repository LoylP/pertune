Dữ liệu hư cấu cho test và bản demo. `{{hours:3}}` được thay bằng thời điểm 3 giờ trước, `{{day:0}}` bằng ngày hôm nay.

`claude/` là bộ ghi chú và bản tin kèm đáp án để chấm Claude Code thật, chạy bằng tay vì tốn token của người chạy: `cd backend && uv run python ../scripts/grade_claude.py [notes|news] [số bài…]`. Cả bộ tốn khoảng 28.000 token. CI không chạy lệnh này.
