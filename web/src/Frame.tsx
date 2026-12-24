import type { ReactNode } from "react";

// Drawn for Pertune on a 24 by 24 grid, one line weight.
const ICONS = {
  today: "M4 5h16v14H4zM4 10h16M9 14.5h6",
  library: "M6 4h12v16l-6-4-6 4z",
  news: "M4 6h16M4 12h16M4 18h10",
  models: "M5 20v-7M12 20V4M19 20v-11",
  usage: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2",
  settings: "M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4M9 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
};

const PAGES = [
  { href: "#/", name: "Hôm nay", icon: ICONS.today },
  { href: "#/library", name: "Kho", icon: ICONS.library },
  { href: "#/news", name: "Tin mới", icon: ICONS.news },
  { href: "#/models", name: "Model mạnh", icon: ICONS.models },
  // On a phone this one is reached from Settings.
  { href: "#/usage", name: "Mức dùng AI", icon: ICONS.usage, place: "md:mt-auto max-md:hidden" },
  { href: "#/settings", name: "Settings", icon: ICONS.settings },
];

/** Navigation at the left on a wide screen, at the bottom on a phone. */
export function Frame({ page, children }: { page: string; children: ReactNode }) {
  return (
    <div className="md:grid md:grid-cols-[13rem_minmax(0,1fr)]">
      <nav
        aria-label="Các trang"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-rule bg-paper px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:sticky md:inset-auto md:top-0 md:h-dvh md:flex-col md:gap-0.5 md:overflow-y-auto md:border-t-0 md:border-r md:px-3 md:py-6"
      >
        <p className="px-3 pb-5 text-2xl font-extrabold tracking-[-0.035em] max-md:hidden">Pertune</p>
        {PAGES.map(({ href, name, icon, place }) => (
          <a
            key={href}
            href={href}
            aria-current={page === href ? "page" : undefined}
            className={`flex items-center rounded-lg font-medium text-muted transition-colors hover:bg-soft hover:text-ink aria-[current=page]:bg-soft aria-[current=page]:font-bold aria-[current=page]:text-ink motion-reduce:transition-none max-md:min-w-0 max-md:flex-1 max-md:flex-col max-md:gap-0.5 max-md:py-1.5 max-md:text-[0.6875rem] max-md:whitespace-nowrap md:gap-2.5 md:px-3 md:py-2.5 md:text-[0.9375rem] ${place ?? ""} ${page === "#/usage" && href === "#/settings" ? "max-md:bg-soft max-md:font-bold max-md:text-ink" : ""}`}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-5 shrink-0 fill-none stroke-current stroke-[1.75] [stroke-linecap:round] [stroke-linejoin:round]"
            >
              <path d={icon} />
            </svg>
            {name}
          </a>
        ))}
      </nav>
      <main className="min-w-0 px-5 pt-8 pb-28 md:px-10 md:pt-10 md:pb-16 xl:px-14">
        <div className="@container max-w-4xl">{children}</div>
      </main>
    </div>
  );
}
