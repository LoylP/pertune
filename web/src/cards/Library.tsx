import { useState } from "react";

import { inChat } from "#host";
import { type Card, cards, type Library as LibraryData, type Story } from "../api/cards";
import { fields, type SavedProblem } from "../api/fields";
import { ProblemBox } from "../fields/Fields";
import { Head } from "../Head";
import { locale, t, type Words } from "../language";
import { explain, moment, sourceName } from "../news/text";
import { NoSession } from "../NoSession";
import { one } from "../Say";
import { Chip, Link, Problem, SHEET } from "../ui";
import { useOnce } from "../useOnce";
import { Boxes } from "./Boxes";
import { Detail } from "./Detail";
import { type OpenCard, useOpenCard } from "./useOpenCard";

const DAY = { weekday: "long", day: "numeric", month: "numeric" } as const;
const PARTS = ["followed", "problems", "seen", "briefed", "earlier", "stories"] as const;
type Part = (typeof PARTS)[number];
const ONLY_IN_APP: Part[] = ["earlier", "stories"];

const NAMES: Record<Part, Words> = {
  followed: "Đang theo dõi",
  problems: "Bài toán đã lưu",
  seen: "Đã xem",
  briefed: "Việc đã giao",
  earlier: "Các ngày trước",
  stories: "Câu chuyện",
};

const EMPTY: Record<Exclude<Part, "stories">, Words> = {
  followed: "Chưa có tin nào. Mở một tin rồi bấm Theo dõi để giữ nó ở đây.",
  problems: "Chưa có bài toán nào. Mở một bài toán ở trang Lĩnh vực rồi bấm Lưu vào Kho.",
  seen: "Tin bạn mở sẽ nằm ở đây.",
  briefed: "Chưa giao việc nào. Mở một tin rồi bấm Giao việc.",
  earlier: "Chưa có tin của ngày nào khác.",
};

/** What the user kept, each kind with its own address. */
export function Library({ address }: { address: string }) {
  const { data: library, setData: setLibrary, problem } = useOnce(cards.library);
  const { data: known } = useOnce(fields.list);
  const wanted = address.split("?")[0]?.split("/")[2];
  const part = PARTS.find((id) => id === wanted) ?? "followed";
  const page = `#/library/${part}`;

  const update = (card: Card) =>
    setLibrary((now) => {
      if (!now) return now;
      const swap = (list: Card[]) => list.map((c) => (c.id === card.id ? card : c));
      const { followed, seen, briefed, earlier } = now;
      return { ...now, followed: swap(followed), seen: swap(seen), briefed: swap(briefed), earlier: swap(earlier) };
    });

  const list = library && part !== "problems" && part !== "stories" ? library[part] : [];
  const open = useOpenCard(address, page, list);
  const saved = known?.saved ?? [];
  const count: Record<Part, number> = {
    followed: library?.followed.length ?? 0,
    problems: saved.length,
    seen: library?.seen.length ?? 0,
    briefed: library?.briefed.length ?? 0,
    earlier: library?.earlier.length ?? 0,
    stories: library?.stories.length ?? 0,
  };
  const parts = inChat ? PARTS.filter((id) => !ONLY_IN_APP.includes(id)) : PARTS;

  return (
    <>
      <Head title={t("Kho")} note={t("Những gì bạn giữ lại, để dùng tiếp.")} />
      {problem === "no-session" ? <NoSession /> : problem && <Problem>{explain(problem)}</Problem>}
      {library && (
        <>
          {!inChat && <Week week={library.week} />}
          <nav aria-label={t("Các mục trong Kho")} className="mt-4 mb-4 flex flex-wrap gap-2">
            {parts.map((id) => (
              <Chip key={id} href={`#/library/${id}`} on={part === id} count={count[id]} only={ONLY_IN_APP.includes(id) ? "app" : undefined}>
                {t(NAMES[id])}
              </Chip>
            ))}
          </nav>
          <section aria-label={t(NAMES[part])}>
            {part !== "stories" && count[part] === 0 && <p className={SHEET}>{t(EMPTY[part])}</p>}
            {part === "problems" && <Saved saved={saved} />}
            {part === "stories" && (
              <div className={SHEET}>
                <Stories library={library} />
              </div>
            )}
            {part === "earlier"
              ? [...Map.groupBy(library.earlier, (card) => card.day)].map(([day, some]) => (
                  <Day key={day} day={day} list={some} open={open} page={page} />
                ))
              : list.length > 0 && <Boxes cards={list} page={page} onOpen={open.onOpen} />}
          </section>
          <Detail open={open} update={update} />
        </>
      )}
    </>
  );
}

function Saved({ saved }: { saved: SavedProblem[] }) {
  return (
    <ul className="grid gap-3.5 @xl:grid-cols-2 @4xl:grid-cols-3 @[80rem]:grid-cols-4">
      {saved.map((entry) => (
        <li key={`${entry.field_id} ${entry.problem.id}`}>
          <SavedBox entry={entry} />
        </li>
      ))}
    </ul>
  );
}

function SavedBox({ entry }: { entry: SavedProblem }) {
  const { field_id, field_name, color, problem, current } = entry;
  return (
    <ProblemBox
      href={current ? `#/fields/${field_id}/${problem.id}` : `#/fields`}
      kind={color}
      problem={problem}
      above={one(field_name)}
      below={current ? t("Mở để xem số mới nhất") : t("Bản lưu, lĩnh vực không còn bài toán này")}
    />
  );
}

type DayProps = { day: string; list: Card[]; open: OpenCard; page: string };

function Day({ day, list, open, page }: DayProps) {
  const [shown, setShown] = useState(open.card?.day === day);
  return (
    <details
      open={shown}
      onToggle={(event) => setShown(event.currentTarget.open)}
      className="mt-3 border-b border-rule pb-3"
    >
      <summary className="cursor-pointer font-semibold">
        {t("{0}, {1} tin", new Date(`${day}T12:00:00`).toLocaleDateString(locale(), DAY), list.length)}
      </summary>
      <div className="mt-4 mb-2">
        <Boxes cards={list} page={page} onOpen={open.onOpen} />
      </div>
    </details>
  );
}

function Week({ week }: { week: LibraryData["week"] }) {
  if (week.shown === 0) return null;
  const facts = [
    { value: `${week.days}/7`, name: t("ngày có đọc bản tin") },
    { value: `${week.opened}/${week.shown}`, name: t("tin đã mở") },
    { value: String(week.briefed), name: t("việc đã giao") },
  ];
  return (
    <section data-only="app" aria-label={t("7 ngày qua")} className={`mt-5 flex flex-wrap items-center gap-x-10 gap-y-3 ${SHEET}`}>
      <h2 className="text-lg font-bold">{t("7 ngày qua")}</h2>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {facts.map(({ value, name }) => (
          <div key={name} className="flex items-baseline gap-2">
            <dd className="text-2xl font-extrabold tracking-[-0.03em]">{value}</dd>
            <dt className="text-sm text-muted">{name}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Stories({ library }: { library: LibraryData }) {
  if (library.stories.length > 0) {
    return (
      <>
        {library.stories_at && (
          <p className="mt-1 text-sm text-muted">
            {t("AI gom từ tin công khai lúc {0}, có thể sai.", moment(library.stories_at))}
          </p>
        )}
        {library.stories.map((story) => (
          <StoryItem key={story.idea} story={story} />
        ))}
      </>
    );
  }
  return (
    <p className="mt-2">
      {library.stories_on
        ? t("Chưa thấy ý nào được ít nhất 3 bài từ 2 nguồn cùng bàn.")
        : t("Gom nhiều bài cùng bàn một ý là việc cần AI, hiện đang tắt.")}{" "}
      {!library.stories_on && <Link href="#/settings/ai">{t("Bật trong Settings, mục AI")}</Link>}
    </p>
  );
}

const CLAIMS = { view: "Ý kiến", evidence: "Bằng chứng", counter: "Ý ngược lại" } as const;

function StoryItem({ story }: { story: Story }) {
  return (
    <article className="mt-6 border-b border-rule pb-6 wrap-anywhere last:border-0 last:pb-0">
      <h3 className="text-2xl leading-tight font-extrabold tracking-[-0.025em]">{story.idea}</h3>
      {(["view", "evidence", "counter"] as const).map((kind) => {
        const claims = story.claims.filter((claim) => claim.kind === kind);
        if (claims.length === 0) {
          return kind === "counter" ? (
            <p key={kind} className="mt-3 text-base">
              {t("Chưa thấy ý kiến ngược lại trong các bài này.")}
            </p>
          ) : null;
        }
        return (
          <div key={kind} className="mt-4 grid gap-x-6 gap-y-1 @xl:grid-cols-[7rem_minmax(0,1fr)]">
            <h4 className="font-bold">{t(CLAIMS[kind])}</h4>
            <ul className="grid gap-2">
              {claims.map((claim) => {
                const from = story.articles[claim.article];
                return (
                  <li key={claim.says}>
                    {claim.who}: {claim.says}{" "}
                    {from && (
                      <a
                        href={from.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-muted underline underline-offset-4"
                      >
                        {from.sources.map(sourceName).join(", ")}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {story.yours.length > 0 && (
        <p className="mt-3 text-base">{t("Liên hệ với bạn: có từ {0}.", story.yours.join(", "))}</p>
      )}
      <details className="mt-3 text-base">
        <summary className="cursor-pointer">{t("{0} bài", story.articles.length)}</summary>
        <ul className="mt-1 grid gap-1">
          {story.articles.map((article) => (
            <li key={article.link}>
              <a
                href={article.link}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {article.title}
              </a>{" "}
              <span className="text-muted">{article.sources.map(sourceName).join(", ")}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
