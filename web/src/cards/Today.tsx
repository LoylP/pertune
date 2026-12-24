import { useCallback, useEffect, useState } from "react";

import { type Card, cards, type Today as TodayData } from "../api/cards";
import { Progress } from "../news/Progress";
import { explain, moment } from "../news/text";
import { lastEnd, usePipelines } from "../news/usePipelines";
import { NoSession } from "../NoSession";
import { Link, Problem } from "../ui";
import { CardItem } from "./CardItem";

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
      <h1 className="text-2xl font-semibold">Hôm nay</h1>
      {problem === "no-session" ? (
        <NoSession />
      ) : (
        problem && <Problem>{explain(problem)}</Problem>
      )}
      {today?.state === "welcome" && <Hello />}
      {today && ["collecting", "no-news", "nothing"].includes(today.state) && (
        <>
          <p className="mt-4">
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
          <p className="text-base text-muted">
            {today.cards.length} thẻ
            {today.news_at && `, tin lấy lúc ${moment(today.news_at)}`}
          </p>
          <ol className="mt-2">
            {today.cards.map((card) => (
              <CardItem key={card.id} card={card} update={update} />
            ))}
          </ol>
          <p className="mt-8 font-semibold">Hết thẻ hôm nay.</p>
          <p className="text-base">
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
      <p className="mt-4">
        Mỗi ngày Pertune chọn tối đa 5 tin AI cho riêng bạn. Trước hết, cho Pertune biết bạn cần gì,
        mất khoảng 2 phút.
      </p>
      <p className="mt-2 text-base text-muted">Câu trả lời chỉ nằm trên máy này.</p>
      <p className="mt-4">
        <Link href="#/welcome">Bắt đầu</Link>
      </p>
      <p className="mt-6 text-base">
        Hoặc xem luôn <Link href="#/news">Tin mới</Link> và <Link href="#/models">Model mạnh</Link>.
      </p>
    </>
  );
}
