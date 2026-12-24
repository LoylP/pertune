import { type ReactNode, type Ref, useSyncExternalStore } from "react";

import { save } from "./api/languages";
import { languages, type Languages, NAMES, t } from "./language";
import { Title } from "./ui";

type Props = { title: ReactNode; note?: ReactNode; focus?: Ref<HTMLHeadingElement>; children?: ReactNode };

/** The top of every page: what it is, its tools, and which languages are on the screen. */
export function Head({ title, note, focus, children }: Props) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <Title focus={focus}>{title}</Title>
        {note && <p className="mt-1.5 text-sm text-muted">{note}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 max-sm:w-full">
        {children}
        <LanguageSwitch />
      </div>
    </header>
  );
}

function LanguageSwitch() {
  const now = useSyncExternalStore(languages.listen, languages.get);
  const { main, second, show } = now;
  if (!second) return null;
  const [one, other] = [main.toUpperCase(), second.toUpperCase()];
  const choices: { show: Languages["show"]; name: string; label: string }[] = [
    { show: "main", name: one, label: NAMES[main] },
    { show: "both", name: `${one} + ${other}`, label: `${NAMES[main]} + ${NAMES[second]}` },
    { show: "second", name: other, label: NAMES[second] },
  ];
  return (
    <div role="group" aria-label={t("Ngôn ngữ đang hiện")} className="flex rounded-xl bg-paper p-1">
      {choices.map((choice) => (
        <button
          key={choice.show}
          type="button"
          title={choice.label}
          aria-pressed={show === choice.show}
          onClick={() => void save({ ...now, show: choice.show })}
          className="cursor-pointer rounded-lg px-2.5 py-1 text-[0.8125rem] font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-paper motion-reduce:transition-none"
        >
          {choice.name}
        </button>
      ))}
    </div>
  );
}
