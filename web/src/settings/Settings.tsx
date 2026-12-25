import { useCallback, useEffect, useState } from "react";

import { AiSection } from "../ai/AiSection";
import { Usage } from "../ai/Usage";
import { type Failure, fetchSystem, type System } from "../api/client";
import { ProfilePart } from "../cards/Profile";
import { t, type Words } from "../language";
import { PipelinesPage } from "../news/Pipelines";
import { Rankings } from "../news/Rankings";
import { SourcesPage } from "../news/Sources";
import { NoSession } from "../NoSession";
import { Chip, Link, Panel, Problem } from "../ui";
import { AssistSection } from "./AssistSection";
import { ClaudeSection } from "./ClaudeSection";
import { DataSection } from "./DataSection";
import { HoursSection } from "./HoursSection";
import { LanguageSection } from "./LanguageSection";
import { OldSection } from "./OldSection";
import { SpacesSection } from "./SpacesSection";

const PARTS: { id: string; name: Words; also?: string[] }[] = [
  { id: "hours", name: "Giờ làm việc" },
  { id: "spaces", name: "Không gian" },
  { id: "news", name: "Bản tin" },
  { id: "claude-code", name: "Claude Code" },
  { id: "ai", name: "AI", also: ["add", "provider"] },
  { id: "usage", name: "Mức dùng AI" },
  { id: "models", name: "Model mạnh" },
  { id: "claude", name: "Claude hỏi Pertune" },
  { id: "language", name: "Ngôn ngữ" },
  { id: "data", name: "Dữ liệu" },
  { id: "old", name: "Dữ liệu cũ" },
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
    <div className="pad @container">
      <h1>Settings</h1>
      <p className="soft small mt-1">{t("Pertune đang chạy, phiên bản {0}", version)}</p>
      <div className="mt-6 grid items-start gap-x-12 gap-y-6 @3xl:grid-cols-[11rem_minmax(0,46rem)]">
        <nav
          aria-label={t("Các mục Settings")}
          className="-ml-2.5 flex flex-wrap gap-0.5 @3xl:sticky @3xl:top-6 @3xl:flex-col @3xl:items-stretch"
        >
          {PARTS.map(({ id, name }) => (
            <Chip key={id} href={`#/settings/${id}`} on={id === part?.id}>
              {t(name)}
            </Chip>
          ))}
        </nav>
        <div className="@container min-w-0">
          {system === undefined && <p>{t("Đang tải…")}</p>}
          {system === "offline" && <Problem>{t("Không tải được Settings. Hãy tải lại trang.")}</Problem>}
          {system === "no-session" && <NoSession />}
          {typeof system === "object" && (
            <>
              {part?.id === "hours" && <HoursSection />}
              {part?.id === "spaces" && <SpacesSection />}
              {part?.id === "news" && <NewsPart address={address} />}
              {part?.id === "claude-code" && <AssistSection />}
              {part?.id === "ai" && <AiSection address={address} lost={lost} />}
              {part?.id === "usage" && <Usage />}
              {part?.id === "models" && <Rankings address={address} />}
              {part?.id === "claude" && <ClaudeSection />}
              {part?.id === "language" && <LanguageSection />}
              {part?.id === "data" && <DataSection system={system} />}
              {part?.id === "old" && <OldSection />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function NewsPart({ address }: { address: string }) {
  const inside = address.split("/")[3];
  if (inside === "sources") return <SourcesPage />;
  if (inside === "pipelines") return <PipelinesPage />;
  return (
    <>
      <Panel id="sources" title={t("Nguồn tin")} note={t("Bật tắt, thêm trang bạn hay đọc, và xem lần lấy tin gần nhất.")}>
        <Link href="#/settings/news/sources">{t("Xem và sửa nguồn tin")}</Link>
      </Panel>
      <ProfilePart />
    </>
  );
}
