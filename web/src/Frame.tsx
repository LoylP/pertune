import type { ReactNode } from "react";

import { inChat } from "#host";
import { t, type Words } from "./language";

// Drawn for Pertune on a 24 by 24 grid, one line weight.
const ICONS = {
  today: "M4 5h16v14H4zM4 10h16M9 14.5h6",
  fields: "M4 20V9l8-5 8 5v11M9 20v-6h6v6",
  library: "M6 4h12v16l-6-4-6 4z",
  news: "M4 6h16M4 12h16M4 18h10",
  models: "M5 20v-7M12 20V4M19 20v-11",
  usage: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2",
  settings: "M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4M9 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
};

type Item = { href: string; name: Words; icon: string; place?: string; onlyInApp?: boolean };

const PAGES: Item[] = [
  { href: "#/", name: "Hôm nay", icon: ICONS.today },
  { href: "#/fields", name: "Lĩnh vực", icon: ICONS.fields },
  { href: "#/news", name: "Tin mới", icon: ICONS.news },
  { href: "#/models", name: "Model mạnh", icon: ICONS.models },
  { href: "#/library", name: "Kho", icon: ICONS.library },
  // On a phone this one is reached from Settings.
  { href: "#/usage", name: "Mức dùng AI", icon: ICONS.usage, place: "md:mt-auto max-md:hidden", onlyInApp: true },
  { href: "#/settings", name: "Settings", icon: ICONS.settings, onlyInApp: true },
];

type Props = { page: string; wide?: boolean; children: ReactNode };

/** Navigation at the left on a wide screen, at the bottom on a phone. */
export function Frame({ page, wide = false, children }: Props) {
  return (
    <div className="md:grid md:grid-cols-[5.5rem_minmax(0,1fr)]">
      <nav
        aria-label={t("Các trang")}
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-rule bg-paper px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:sticky md:inset-auto md:top-0 md:h-dvh md:flex-col md:gap-1 md:overflow-y-auto md:border-t-0 md:px-1.5 md:py-4"
      >
        <p className="pb-4 text-center text-base font-extrabold tracking-[-0.03em] max-md:hidden">Pertune</p>
        {PAGES.filter(({ onlyInApp }) => !(onlyInApp && inChat)).map(({ href, name, icon, place }) => (
          <a
            key={href}
            href={href}
            aria-current={page === href ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-xl text-[0.6875rem] font-medium whitespace-nowrap text-muted transition-colors hover:bg-soft hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-semibold aria-[current=page]:text-paper motion-reduce:transition-none max-md:min-w-0 max-md:flex-1 max-md:gap-0.5 max-md:py-1.5 max-md:text-[0.625rem] max-md:tracking-[-0.02em] md:py-2.5 ${place ?? ""} ${page === "#/usage" && href === "#/settings" ? "max-md:bg-ink max-md:font-semibold max-md:text-paper" : ""}`}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-5 shrink-0 fill-none stroke-current stroke-[1.75] [stroke-linecap:round] [stroke-linejoin:round] md:size-5.5"
            >
              <path d={icon} />
            </svg>
            {t(name)}
          </a>
        ))}
      </nav>
      <main className="min-w-0 px-4 pt-6 pb-28 md:px-6 md:pb-12">
        <div className={`@container mx-auto ${wide ? "max-w-[100rem]" : "max-w-6xl"}`}>{children}</div>
      </main>
    </div>
  );
}
