import { useCallback, useEffect, useState } from "react";

import { AiSection } from "../ai/AiSection";
import { type Failure, fetchSystem, type System } from "../api/client";
import { ProfilePage } from "../cards/Profile";
import { Head } from "../Head";
import { t, type Words } from "../language";
import { PipelinesPage } from "../news/Pipelines";
import { SourcesPage } from "../news/Sources";
import { NoSession } from "../NoSession";
import { Link, Panel, Problem } from "../ui";
import { ChatSection } from "./ChatSection";
import { ClaudeSection } from "./ClaudeSection";
import { LanguageSection } from "./LanguageSection";

const PARTS: { id: string; name: Words; also?: string[] }[] = [
  { id: "ai", name: "AI", also: ["add", "provider"] },
  { id: "chat", name: "Dùng trong khung chat AI" },
  { id: "language", name: "Ngôn ngữ" },
  { id: "profile", name: "Sở thích" },
  { id: "sources", name: "Nguồn tin", also: ["pipelines"] },
  { id: "claude", name: "Claude hỏi Pertune" },
  { id: "data", name: "Dữ liệu" },
];

/** Every part has its own address, so a reload or a link opens the same one. */
export function Settings({ address, version }: { address: string; version: string }) {
  const [system, setSystem] = useState<System | Failure>();
  const wanted = address.split("/")[2] ?? "";
  const part = PARTS.find(({ id, also }) => id === wanted || also?.includes(wanted)) ?? PARTS[0];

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
      <Head title="Settings" note={t("Pertune đang chạy, phiên bản {0}", version)} />
      <div className="mt-5 grid items-start gap-x-6 gap-y-4 @3xl:grid-cols-[13.5rem_minmax(0,1fr)]">
        <nav
          aria-label={t("Các mục Settings")}
          className="flex flex-wrap gap-1.5 @3xl:sticky @3xl:top-4 @3xl:flex-col @3xl:gap-0.5"
        >
          {PARTS.map(({ id, name }) => (
            <a
              key={id}
              href={`#/settings/${id}`}
              aria-current={id === part?.id ? "page" : undefined}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-paper hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-semibold aria-[current=page]:text-paper motion-reduce:transition-none @max-3xl:bg-paper"
            >
              {t(name)}
            </a>
          ))}
          <a href="#/usage" className="rounded-lg px-3 py-2 text-sm font-medium text-muted @max-3xl:bg-paper md:hidden">
            {t("Mức dùng AI")}
          </a>
        </nav>
        <div className="min-w-0 [&>:first-child]:mt-0">
          {system === undefined && <p>{t("Đang tải…")}</p>}
          {system === "offline" && <Problem>{t("Không tải được Settings. Hãy tải lại trang.")}</Problem>}
          {system === "no-session" && <NoSession />}
          {typeof system === "object" && (
            <>
              {part?.id === "ai" && <AiSection address={address} lost={lost} />}
              {part?.id === "chat" && <ChatSection />}
              {part?.id === "language" && <LanguageSection />}
              {part?.id === "profile" && <ProfilePage />}
              {wanted === "sources" && <SourcesPage />}
              {wanted === "pipelines" && <PipelinesPage />}
              {part?.id === "claude" && <ClaudeSection />}
              {part?.id === "data" && <Data system={system} />}
            </>
          )}
        </div>
      </div>
    </>
  );
}

const ENCRYPTION: Record<System["disk_encryption"], Words> = {
  on: "Ổ đĩa của máy đã được mã hoá.",
  off: "Ổ đĩa của máy chưa được mã hoá. Nếu mất máy, người khác có thể đọc dữ liệu này. Bật FileVault trong System Settings, mục Privacy & Security.",
  unknown: "Pertune không kiểm tra được ổ đĩa đã mã hoá hay chưa. Bạn nên tự kiểm tra trong cài đặt của máy.",
};

function Data({ system }: { system: System }) {
  return (
    <>
      <Panel id="place" title={t("Nơi lưu")} note={t("Dữ liệu của bạn không rời máy này.")}>
        <code className="block rounded-lg bg-soft p-3 text-sm wrap-anywhere">{system.data_dir}</code>
        <p className="mt-3 text-sm text-muted">
          {t("Mỗi lần cập nhật bằng make update, Pertune sao lưu dữ liệu trước. Chạy make restore để lấy lại bản cũ.")}
        </p>
      </Panel>
      <Panel id="encryption" title={t("Mã hoá ổ đĩa")}>
        <p className={system.disk_encryption === "off" ? "text-alert" : ""}>{t(ENCRYPTION[system.disk_encryption])}</p>
      </Panel>
      <Panel id="about-you" title={t("Dữ liệu về bạn")}>
        <Link href="#/settings/profile">{t("Xem và xoá ở mục Sở thích")}</Link>
      </Panel>
    </>
  );
}
