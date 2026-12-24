import { t } from "./language";
export function NoSession() {
  return (
    <div role="alert" className="mt-4">
      <p className="font-semibold">{t("Trình duyệt này chưa được Pertune mở.")}</p>
      <p className="mt-2">{t("Để người khác hoặc chương trình khác trên máy không xem được trang này, bạn cần mở app từ Terminal. Dừng Pertune bằng Ctrl+C, rồi chạy lại")}{" "}<code>make app</code>.
      </p>
    </div>
  );
}
