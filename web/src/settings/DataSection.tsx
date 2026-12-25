import { useEffect, useState } from "react";

import type { System } from "../api/client";
import { type Backups, work } from "../api/work";
import { number, t, type Words } from "../language";
import { Panel, Problem } from "../ui";
import { useAction } from "../useAction";
import { useWork } from "../work/state";
import { explainWork } from "../work/text";
import { moment } from "../work/time";

const ENCRYPTION: Record<System["disk_encryption"], Words> = {
  on: "Ổ đĩa của máy đã được mã hoá.",
  off: "Ổ đĩa của máy chưa được mã hoá. Nếu mất máy, người khác có thể đọc dữ liệu này. Bật FileVault trong System Settings, mục Privacy & Security.",
  unknown: "Pertune không kiểm tra được ổ đĩa đã mã hoá hay chưa. Bạn nên tự kiểm tra trong cài đặt của máy.",
};

export function DataSection({ system }: { system: System }) {
  return (
    <>
      <Panel id="place" title={t("Nơi lưu")} note={t("Việc, ghi chú và lịch chỉ nằm ở đây.")}>
        <code className="block rounded-lg bg-soft p-3 text-sm wrap-anywhere">{system.data_dir}</code>
      </Panel>
      <Panel id="encryption" title={t("Mã hoá ổ đĩa")}>
        <p className={system.disk_encryption === "off" ? "text-alert" : ""}>{t(ENCRYPTION[system.disk_encryption])}</p>
      </Panel>
      <BackupList />
    </>
  );
}

function BackupList() {
  const { view, reload } = useWork();
  const { busy, problem, run } = useAction();
  const [backups, setBackups] = useState<Backups>();
  const [loadProblem, setLoadProblem] = useState<string>();
  const [sure, setSure] = useState<{ name: string; to: "restore" | "delete" }>();
  const [restored, setRestored] = useState(false);

  async function load() {
    const result = await work.backups();
    setLoadProblem(result.problem);
    if (result.data) setBackups(result.data);
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
  }, []);

  const failed = problem ?? loadProblem;
  return (
    <Panel
      id="backups"
      title={t("Sao lưu")}
      note={t("Mỗi ngày một bản khi Pertune chạy, cùng một bản trước mỗi lần cập nhật. Nằm trong thư mục ở trên, không rời máy.")}
    >
      {backups && (
        <p className={backups.today ? "" : "text-late"}>
          {backups.today ? t("Hôm nay đã sao lưu.") : t("Hôm nay chưa sao lưu được.")}
        </p>
      )}
      <p role="status">{restored && t("Đã khôi phục. Bản vừa thay cũng được giữ trong danh sách.")}</p>
      {failed && <Problem>{explainWork(failed)}</Problem>}
      <ul aria-label={t("Các bản sao lưu")} className="mt-3">
        {backups?.items.map(({ name, at, size, daily }) => (
          <li key={name} className="border-b border-rule py-2">
            <div className="flex flex-wrap items-center gap-x-3">
              <span className="min-w-0 flex-1">
                {moment(at, view?.today ?? "")}
                <span className="small soft block">
                  {daily ? t("Hằng ngày") : t("Trước khi cập nhật hoặc khôi phục")}, {number(size / 1_000_000, 1)} MB
                </span>
              </span>
              <button type="button" className="quiet" onClick={() => setSure({ name, to: "restore" })}>
                {t("Khôi phục")}
              </button>
              <button type="button" className="quiet" onClick={() => setSure({ name, to: "delete" })}>
                {t("Xoá")}
              </button>
            </div>
            {sure?.name === name && (
              <div className="mt-2 rounded-xl bg-soft p-4">
                <p>
                  {sure.to === "restore"
                    ? t("Việc, ghi chú và lịch trở về như ở bản này. Pertune sao lưu bản hiện tại trước khi thay.")
                    : t("Xoá hẳn bản này? Không lấy lại được.")}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="btn go"
                    disabled={busy}
                    onClick={() => {
                      const restore = sure.to === "restore";
                      void run<unknown>(
                        () => (restore ? work.restore(name) : work.deleteBackup(name)),
                        () => {
                          setSure(undefined);
                          setRestored(restore);
                          void load();
                          if (restore) void reload();
                        },
                      );
                    }}
                  >
                    {sure.to === "restore" ? t("Khôi phục bản này") : t("Xoá hẳn")}
                  </button>
                  <button type="button" className="quiet" onClick={() => setSure(undefined)}>
                    {t("Giữ nguyên")}
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
