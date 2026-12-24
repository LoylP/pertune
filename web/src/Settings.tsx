import { useCallback, useEffect, useState } from "react";

import { AiSection } from "./ai/AiSection";
import { type Failure, fetchSystem, type System } from "./api/client";
import { ProfilePage } from "./cards/Profile";
import { ClaudeSection } from "./ClaudeSection";
import { PipelinesPage } from "./news/Pipelines";
import { SourcesPage } from "./news/Sources";
import { NoSession } from "./NoSession";
import { Panel, Problem, Title } from "./ui";

const TABS = [
  { id: "profile", name: "Sở thích", also: [] },
  { id: "ai", name: "AI", also: ["add", "provider"] },
  { id: "sources", name: "Nguồn tin", also: ["pipelines"] },
  { id: "claude", name: "Claude", also: [] },
  { id: "data", name: "Dữ liệu", also: [] },
];

/** Every part has its own address, so a reload or a link opens the same one. */
export function Settings({ address, version }: { address: string; version: string }) {
  const [system, setSystem] = useState<System | Failure>();
  const part = address.split("/")[2] ?? "";
  const tab = TABS.find(({ id, also }) => id === part || also.includes(part)) ?? TABS[0];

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
      <Title>Settings</Title>
      <p className="mt-2 text-sm text-muted">Pertune đang chạy, phiên bản {version}</p>
      <nav aria-label="Các mục Settings" className="mt-6 mb-7 flex flex-wrap gap-1.5">
        {TABS.map(({ id, name }) => (
          <a
            key={id}
            href={`#/settings/${id}`}
            aria-current={id === tab?.id ? "page" : undefined}
            className="rounded-lg px-3 py-1.5 text-[0.9375rem] font-medium text-muted transition-colors hover:bg-soft hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-semibold aria-[current=page]:text-paper motion-reduce:transition-none"
          >
            {name}
          </a>
        ))}
      </nav>
      {system === undefined && <p>Đang tải…</p>}
      {system === "offline" && (
        <Problem>Không tải được Settings. Hãy tải lại trang.</Problem>
      )}
      {system === "no-session" && <NoSession />}
      {typeof system === "object" && (
        <>
          {tab?.id === "profile" && <ProfilePage />}
          {tab?.id === "ai" && <AiSection address={address} lost={lost} />}
          {part === "sources" && <SourcesPage />}
          {part === "pipelines" && <PipelinesPage />}
          {tab?.id === "claude" && <ClaudeSection />}
          {tab?.id === "data" && <Data system={system} />}
        </>
      )}
    </>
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
    <>
      <Panel id="place" title="Nơi lưu" note="Dữ liệu của bạn không rời máy này.">
        <code className="block rounded-lg bg-soft p-3 text-sm wrap-anywhere">{system.data_dir}</code>
      </Panel>
      <Panel id="encryption" title="Mã hoá ổ đĩa">
        <p className={system.disk_encryption === "off" ? "text-alert" : ""}>
          {ENCRYPTION[system.disk_encryption]}
        </p>
      </Panel>
    </>
  );
}
