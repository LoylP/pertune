import type { ReactNode } from "react";

import type { Run } from "./api/assist";
import { useAssist } from "./claude/state";
import { JOBS } from "./claude/text";
import { Icon, type IconName } from "./icons";
import { t, type Words } from "./language";
import { useWork } from "./work/state";
import { leftToday } from "./work/today";

const PAGES: { href: string; name: Words; icon: IconName }[] = [
  { href: "#/", name: "Hôm nay", icon: "today" },
  { href: "#/tasks", name: "Việc", icon: "tasks" },
  { href: "#/week", name: "Lịch", icon: "week" },
  { href: "#/notes", name: "Ghi chú", icon: "notes" },
  { href: "#/news", name: "Bản tin", icon: "news" },
];

export const SHORTCUT = /Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl";

/** Navigation at the left on a wide screen, at the bottom on a phone. */
export function Frame({ page, children }: { page: string; children: ReactNode }) {
  const { view, setCapture } = useWork();
  const { running } = useAssist();
  const left = view ? leftToday(view) : 0;
  return (
    <div className="shell">
      <nav className="side" aria-label={t("Các trang")}>
        <div className="brand">Pertune</div>
        <button type="button" className="btn quick" onClick={() => setCapture({ on: true, note: false })}>
          <Icon name="plus" />
          <span>{t("Ghi nhanh")}</span>
          <kbd aria-hidden="true">{SHORTCUT} K</kbd>
        </button>
        {PAGES.map(({ href, name, icon }) => (
          <a key={href} href={href} className="nav" aria-current={href === page ? "page" : undefined}>
            <Icon name={icon} />
            {t(name)}
            {href === "#/" && left > 0 && (
              <span className="n">
                {left}
                <span className="sr"> {t("việc còn lại")}</span>
              </span>
            )}
          </a>
        ))}
        <span className="sp" />
        <div role="status">
          {running[0] && (
            <Working job={running[0].job} subject={running[0].subject} />
          )}
        </div>
        <a href="#/settings" className="nav set" aria-current={page === "#/settings" ? "page" : undefined}>
          <Icon name="settings" />
          Settings
        </a>
      </nav>
      <main className="sheet">{children}</main>
    </div>
  );
}

/** What Claude is doing now, and the way back to it. */
function Working({ job, subject }: Pick<Run, "job" | "subject">) {
  const { setOpen } = useWork();
  const words = (
    <>
      <span className="spin" />
      <span>{t(JOBS[job])}…</span>
    </>
  );
  if (job === "solve") {
    return (
      <button type="button" className="running" onClick={() => setOpen({ kind: "task", id: subject, ways: true })}>
        {words}
      </button>
    );
  }
  return (
    <a className="running" href={job === "split" ? `#/notes/${subject}` : "#/news"}>
      {words}
    </a>
  );
}

/** The way to Settings on a phone, where the menu has no room for it. */
export const Gear = () => (
  <a href="#/settings" className="quiet gear" aria-label="Settings">
    <Icon name="settings" />
  </a>
);
