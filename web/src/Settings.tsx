import { useCallback, useEffect, useState } from "react";

import { AiSection } from "./ai/AiSection";
import { type Failure, fetchSystem, type System } from "./api/client";
import { Problem, Section } from "./ui";

export function Settings() {
  const [system, setSystem] = useState<System | Failure>();

  const lost = useCallback(() => setSystem("no-session"), []);

  useEffect(() => {
    const load = () => void fetchSystem().then(setSystem);
    load();
    // Coming back to an old tab: Pertune may have restarted since.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      {system === undefined && <p className="mt-4">Đang tải…</p>}
      {system === "offline" && (
        <Problem>Không tải được Settings. Hãy tải lại trang.</Problem>
      )}
      {system === "no-session" && <NoSession />}
      {typeof system === "object" && (
        <>
          <AiSection lost={lost} />
          <Data system={system} />
        </>
      )}
    </>
  );
}

function NoSession() {
  return (
    <div role="alert" className="mt-4">
      <p className="font-semibold">Trình duyệt này chưa được Pertune mở.</p>
      <p className="mt-2">
        Để người khác hoặc chương trình khác trên máy không xem được Settings, bạn
        cần mở app từ Terminal. Dừng Pertune bằng Ctrl+C, rồi chạy lại{" "}
        <code>make app</code>.
      </p>
    </div>
  );
}

const ENCRYPTION = {
  on: "Ổ đĩa của máy đã được mã hoá.",
  off: "Ổ đĩa của máy chưa được mã hoá. Nếu mất máy, người khác có thể đọc dữ liệu này. Bật FileVault trong System Settings, mục Privacy & Security.",
  unknown:
    "Pertune không kiểm tra được ổ đĩa đã mã hoá hay chưa. Bạn nên tự kiểm tra trong cài đặt của máy.",
};

function Data({ system }: { system: System }) {
  return (
    <Section id="data" title="Dữ liệu">
      <p className="mt-2">
        Nằm trên máy này, tại{" "}
        <code className="text-base wrap-anywhere">{system.data_dir}</code>
      </p>
      <p className={system.disk_encryption === "off" ? "mt-2 text-alert" : "mt-2"}>
        {ENCRYPTION[system.disk_encryption]}
      </p>
    </Section>
  );
}
