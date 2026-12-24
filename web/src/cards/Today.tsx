import { useCallback, useEffect, useState } from "react";

import { type Card, cards, type Today as TodayData } from "../api/cards";
import { Progress } from "../news/Progress";
import { explain, longDate, moment } from "../news/text";
import { lastEnd, usePipelines } from "../news/usePipelines";
import { NoSession } from "../NoSession";
import { Link, Problem, Title } from "../ui";
import { CARD_GRID, CardItem } from "./CardItem";

export function Today() {
  const pipelines = usePipelines();
  const [today, setToday] = useState<TodayData>();
  const [problem, setProblem] = useState<string>();
  // Cards appear when news arrives, and get their Vietnamese text when the AI is done.
  const ended = lastEnd(pipelines.get("news")) + lastEnd(pipelines.get("cards"));

  const load = useCallback(async () => {
    const result = await cards.today();
    setProblem(result.problem);
    if (result.data) setToday(result.data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
    // An old tab may still show yesterday.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load, ended]);

  const update = (card: Card) =>
    setToday((now) => now && { ...now, cards: now.cards.map((c) => (c.id === card.id ? card : c)) });

  return (
    <>
      <Title>
        <span className="sr-only">Hôm nay, </span>
        {longDate(today?.cards[0]?.day)}
      </Title>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
      {today?.state === "welcome" && <Hello />}
      {today && ["collecting", "no-news", "nothing"].includes(today.state) && (
        <>
          <p className="mt-6 text-xl font-bold">
            {today.state === "collecting" && "Đang lấy tin, thẻ sẽ hiện sau vài giây."}
            {today.state === "no-news" && "Chưa có tin của hôm nay để chọn thẻ."}
            {today.state === "nothing" &&
              "Chưa có tin mới nào hợp với bạn. Pertune không lấy bài cũ để lấp chỗ."}
          </p>
          <Progress id="news" state={pipelines} action="Lấy tin ngay" />
        </>
      )}
      {today?.state === "ready" && (
        <>
          <p className="mt-2 text-sm text-muted">
            {today.cards.length} thẻ cho hôm nay.
            {today.news_at && ` Tin lấy lúc ${moment(today.news_at)}.`}
          </p>
          <ol className={`${CARD_GRID} mt-7`}>
            {today.cards.map((card, index) => (
              <CardItem
                key={card.id}
                card={card}
                update={update}
                lead={index === 0}
                // Under the first card come pairs, so an odd one out takes the whole row.
                wide={index > 0 && index % 2 === 1 && index === today.cards.length - 1}
              />
            ))}
          </ol>
          <p className="mt-10 text-2xl font-extrabold tracking-[-0.025em]">Hết thẻ hôm nay.</p>
          <p className="mt-1 text-muted">
            Mai có thẻ mới. Còn muốn đọc thêm thì xem <Link href="#/news">Tin mới</Link> hoặc{" "}
            <Link href="#/library">Kho</Link>.
          </p>
        </>
      )}
    </>
  );
}

function Hello() {
  return (
    <>
      <div data-need="help" data-lead="" className="mt-7 rounded-card bg-need-deep p-6 text-white @xl:p-9">
        <h2 className="text-2xl leading-[1.18] font-extrabold tracking-[-0.03em] @xl:text-4xl">
          Mỗi ngày tối đa 5 tin AI, chọn cho riêng bạn
        </h2>
        <p className="mt-3">
          Trước hết, cho Pertune biết bạn cần gì, mất khoảng 2 phút. Câu trả lời chỉ nằm trên máy này.
        </p>
        <div className="mt-6">
          <a
            href="#/welcome"
            className="inline-block rounded-lg bg-white px-4 py-2.5 font-semibold text-need-deep transition-colors hover:bg-white/90"
          >
            Bắt đầu
          </a>
        </div>
      </div>
      <p className="mt-6">
        Hoặc xem luôn <Link href="#/news">Tin mới</Link> và <Link href="#/models">Model mạnh</Link>.
      </p>
    </>
  );
}
