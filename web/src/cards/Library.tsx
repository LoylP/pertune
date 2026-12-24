import { useCallback, useEffect, useState } from "react";

import { type Card, cards, type Library as LibraryData, type Story } from "../api/cards";
import { explain, moment } from "../news/text";
import { NoSession } from "../NoSession";
import { Link, Problem, Section, SHEET, Title } from "../ui";
import { Boxes } from "./Boxes";
import { Detail } from "./Detail";
import { type OpenCard, useOpenCard } from "./useOpenCard";

const DAY = { weekday: "long", day: "numeric", month: "numeric" } as const;

export function Library({ address }: { address: string }) {
  const [library, setLibrary] = useState<LibraryData>();
  const [problem, setProblem] = useState<string>();

  const load = useCallback(async () => {
    const result = await cards.library();
    setProblem(result.problem);
    if (result.data) setLibrary(result.data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
  }, [load]);

  const update = (card: Card) =>
    setLibrary((now) => {
      if (!now) return now;
      const swap = (list: Card[]) => list.map((c) => (c.id === card.id ? card : c));
      return { ...now, followed: swap(now.followed), earlier: swap(now.earlier) };
    });

  const open = useOpenCard(address, "#/library", library ? [...library.followed, ...library.earlier] : []);

  return (
    <>
      <Title>Kho</Title>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
      {library && (
        <>
          <Week week={library.week} />
          <Section id="followed" title="Đang theo dõi" bare>
            {library.followed.length === 0 && (
              <p className="mt-2">Chưa có tin nào. Mở một tin rồi bấm Theo dõi để giữ nó ở đây.</p>
            )}
            <div className="mt-4">
              <Boxes cards={library.followed} page="#/library" onOpen={open.onOpen} />
            </div>
          </Section>
          <Section id="earlier" title="Các ngày trước" bare>
            {library.earlier.length === 0 && <p className="mt-2">Chưa có tin của ngày nào khác.</p>}
            {[...Map.groupBy(library.earlier, (card) => card.day)].map(([day, list]) => (
              <Day key={day} day={day} list={list} open={open} />
            ))}
          </Section>
          <Section id="stories" title="Câu chuyện" bare>
            <div className={`mt-4 ${SHEET}`}>
              <Stories library={library} />
            </div>
          </Section>
          <Detail open={open} update={update} />
        </>
      )}
    </>
  );
}

type DayProps = { day: string; list: Card[]; open: OpenCard };

function Day({ day, list, open }: DayProps) {
  const [shown, setShown] = useState(open.card?.day === day);
  return (
    <details
      open={shown}
      onToggle={(event) => setShown(event.currentTarget.open)}
      className="mt-3 border-b border-rule pb-3"
    >
      <summary className="cursor-pointer font-semibold">
        {new Date(`${day}T12:00:00`).toLocaleDateString("vi-VN", DAY)}, {list.length} tin
      </summary>
      <div className="mt-4 mb-2">
        <Boxes cards={list} page="#/library" onOpen={open.onOpen} />
      </div>
    </details>
  );
}

function Week({ week }: { week: LibraryData["week"] }) {
  if (week.shown === 0) return null;
  return (
    <p className="mt-2 text-sm text-muted">
      7 ngày qua: bạn đọc bản tin trong {week.days} ngày, mở {week.opened} trên {week.shown} tin, giao{" "}
      {week.briefed} việc.
    </p>
  );
}

function Stories({ library }: { library: LibraryData }) {
  if (library.stories.length > 0) {
    return (
      <>
        {library.stories_at && (
          <p className="mt-1 text-sm text-muted">
            AI gom từ tin công khai lúc {moment(library.stories_at)}, có thể sai.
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
        ? "Chưa thấy ý nào được ít nhất 3 bài từ 2 nguồn cùng bàn."
        : "Gom nhiều bài cùng bàn một ý là việc cần AI, hiện đang tắt. "}
      {!library.stories_on && <Link href="#/settings/ai">Bật trong Settings, mục AI</Link>}
    </p>
  );
}

const KINDS = { view: "Ý kiến", evidence: "Bằng chứng", counter: "Ý ngược lại" } as const;

function StoryItem({ story }: { story: Story }) {
  return (
    <article className="mt-6 border-b border-rule pb-6 wrap-anywhere last:border-0 last:pb-0">
      <h3 className="text-2xl leading-tight font-extrabold tracking-[-0.025em]">{story.idea}</h3>
      {(["view", "evidence", "counter"] as const).map((kind) => {
        const claims = story.claims.filter((claim) => claim.kind === kind);
        if (claims.length === 0) {
          return kind === "counter" ? (
            <p key={kind} className="mt-3 text-base">
              Chưa thấy ý kiến ngược lại trong các bài này.
            </p>
          ) : null;
        }
        return (
          <div key={kind} className="mt-4 grid gap-x-6 gap-y-1 @xl:grid-cols-[7rem_minmax(0,1fr)]">
            <h4 className="font-bold">{KINDS[kind]}</h4>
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
                        {from.sources.join(", ")}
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
        <p className="mt-3 text-base">Liên hệ với bạn: có từ {story.yours.join(", ")}.</p>
      )}
      <details className="mt-3 text-base">
        <summary className="cursor-pointer">{story.articles.length} bài</summary>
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
              <span className="text-muted">{article.sources.join(", ")}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
