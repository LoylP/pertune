import { useCallback, useEffect, useState } from "react";

import { type Card, cards, type Kind, type Today as TodayData } from "../api/cards";
import { matches } from "../ai/text";
import { Progress } from "../news/Progress";
import { explain, longDate, moment } from "../news/text";
import { lastEnd, usePipelines } from "../news/usePipelines";
import { NoSession } from "../NoSession";
import { Button, Link, Problem, SHEET, Title } from "../ui";
import { useAction } from "../useAction";
import { Boxes } from "./Boxes";
import { Detail } from "./Detail";
import { KIND_IDS, KINDS, searchable } from "./text";
import { useOpenCard } from "./useOpenCard";

const WHILE_WRITING_MS = 2000;

export function Today({ address }: { address: string }) {
  const pipelines = usePipelines();
  const [today, setToday] = useState<TodayData>();
  const [problem, setProblem] = useState<string>();
  // News, pictures and the words of the AI arrive one after the other.
  const news = lastEnd(pipelines.get("news"));
  const ended = news + lastEnd(pipelines.get("pages")) + lastEnd(pipelines.get("cards"));
  const running = pipelines.get("cards")?.running ?? false;
  const waiting = today?.state === "writing" || Boolean(today?.progress);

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
  }, [load, ended, running]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), WHILE_WRITING_MS);
    return () => clearInterval(timer);
  }, [load, waiting]);

  const update = (card: Card) =>
    setToday((now) => now && { ...now, cards: now.cards.map((c) => (c.id === card.id ? card : c)) });

  if (today?.state === "ready") {
    return <Ready today={today} setToday={setToday} update={update} address={address} problem={problem} />;
  }
  return (
    <>
      <Heading />
      {problem === "no-session" ? <NoSession /> : problem && <Problem>{explain(problem)}</Problem>}
      {today?.state === "welcome" && <Hello />}
      {today?.state === "writing" && <Waiting today={today} setToday={setToday} />}
      {today && ["collecting", "no-news", "nothing"].includes(today.state) && (
        <div className={`mt-5 ${SHEET}`}>
          <p className="text-xl font-bold">
            {today.state === "collecting" && "Đang lấy tin, bản tin sẽ hiện sau vài giây."}
            {today.state === "no-news" && "Chưa có tin của hôm nay để chọn."}
            {today.state === "nothing" &&
              "Chưa có tin mới nào hợp với bạn. Pertune không lấy bài cũ để lấp chỗ."}
          </p>
          <Progress id="news" state={pipelines} action="Lấy tin ngay" />
        </div>
      )}
    </>
  );
}

function Heading({ day }: { day?: string }) {
  return (
    <Title>
      <span className="sr-only">Hôm nay, </span>
      {longDate(day)}
    </Title>
  );
}

type ReadyProps = {
  today: TodayData;
  setToday: (today: TodayData) => void;
  update: (card: Card) => void;
  address: string;
  problem: string | undefined;
};

function Ready({ today, setToday, update, address, problem }: ReadyProps) {
  const [kind, setKind] = useState<Kind>();
  const [search, setSearch] = useState("");
  const all = today.cards;
  const shown = all.filter(
    (card) => (!kind || card.kind === kind) && matches(search.trim(), ...searchable(card)),
  );
  const open = useOpenCard(address, "#/", shown);
  const large = shown.filter((card) => card.large);
  const small = shown.filter((card) => !card.large);
  const seen = all.filter((card) => card.opened || card.skipped).length;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <Heading day={all[0]?.day} />
          <p className="mt-1.5 text-sm text-muted">
            {all.length} tin chọn cho bạn.
            {today.news_at && ` Tin lấy lúc ${moment(today.news_at)}.`}
          </p>
        </div>
        <div className="flex items-center gap-4 max-sm:w-full">
          <label className="grid w-28 shrink-0 gap-1.5 text-xs text-muted">
            Đã xem {seen}/{all.length}
            <progress
              value={seen}
              max={all.length}
              className="h-1.5 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-good [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-good"
            />
          </label>
          <input
            type="search"
            aria-label="Tìm trong hôm nay"
            placeholder="Tìm trong hôm nay"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-60 min-w-0 rounded-xl border border-field bg-paper px-3 py-2 text-sm placeholder:text-muted max-sm:grow"
          />
        </div>
      </header>
      {problem && <Problem>{explain(problem)}</Problem>}
      <About today={today} setToday={setToday} />

      <div role="group" aria-label="Loại tin" className="mt-4 mb-4 flex flex-wrap gap-2">
        <Chip on={!kind} count={all.length} onClick={() => setKind(undefined)}>
          Tất cả
        </Chip>
        {KIND_IDS.map((id) => ({ id, count: all.filter((card) => card.kind === id).length }))
          .filter(({ count }) => count > 0)
          .sort((a, b) => b.count - a.count)
          .map(({ id, count }) => (
            <Chip key={id} kind={id} on={kind === id} count={count} onClick={() => setKind(kind === id ? undefined : id)}>
              {KINDS[id]}
            </Chip>
          ))}
      </div>

      {shown.length === 0 && <p className="py-10 text-center">Không có tin nào khớp.</p>}
      {large.length > 0 && <Boxes cards={large} page="#/" large onOpen={open.onOpen} />}
      {small.length > 0 && (
        <>
          {large.length > 0 && <h2 className="mt-5 mb-2.5 text-[0.9375rem] font-semibold">Thêm {small.length} tin</h2>}
          <Boxes cards={small} page="#/" onOpen={open.onOpen} />
        </>
      )}
      {shown.length === all.length && (
        <p className="mt-6 text-sm text-muted">
          <strong className="text-ink">Hết tin hôm nay.</strong> Mai có bản tin mới. Muốn đọc thêm thì xem{" "}
          <Link href="#/news">Tin mới</Link> hoặc <Link href="#/library">Kho</Link>.
        </p>
      )}
      <Detail open={open} update={update} />
    </>
  );
}

type ChipProps = { kind?: Kind; on: boolean; count: number; onClick: () => void; children: string };

function Chip({ kind, on, count, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      data-kind={kind}
      aria-pressed={on}
      onClick={onClick}
      className="flex cursor-pointer items-center gap-2 rounded-lg bg-paper px-3 py-1.5 text-[0.8125rem] font-medium transition-colors hover:bg-rule aria-pressed:bg-ink aria-pressed:text-paper motion-reduce:transition-none"
    >
      {kind && <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-kind" />}
      {children} <span className={on ? "" : "text-muted"}>{count}</span>
    </button>
  );
}

type AboutProps = { today: TodayData; setToday: (today: TodayData) => void };

/** One line about who wrote these words, when there is something to do about it. */
function About({ today, setToday }: AboutProps) {
  const { busy, problem, run } = useAction();
  if (today.progress) {
    return (
      <Line>
        <span role="status">
          AI đang viết lại bằng tiếng Việt, xong {today.progress.done} trên {today.progress.total} tin.
        </span>
      </Line>
    );
  }
  if (today.can_renew) {
    return (
      <Line>
        AI đã viết xong những tin khác. Đổi sang bản tin tiếng Việt? Tin bạn đã xem vẫn được giữ.
        <Button primary disabled={busy} onClick={() => void run(() => cards.renew(), setToday)}>
          Đổi bản tin
        </Button>
        {problem && <Problem>{explain(problem)}</Problem>}
      </Line>
    );
  }
  if (today.cards.some((card) => card.written_by)) return null;
  return (
    <Line>
      Tin đang giữ chữ gốc, phần lớn là tiếng Anh. Để AI đọc bài và viết lại ngắn gọn bằng tiếng Việt:
      <Link href="#/settings/ai">Chọn AI viết bản tin</Link>
    </Line>
  );
}

function Line({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-paper px-4 py-3 text-sm">
      {children}
    </div>
  );
}

function Waiting({ today, setToday }: AboutProps) {
  const { busy, problem, run } = useAction();
  const { progress } = today;
  return (
    <div className={`mt-5 ${SHEET}`}>
      <p className="text-xl font-bold">AI đang đọc tin và viết lại cho bạn.</p>
      <p role="status" className="mt-2">
        {progress ? `Xong ${progress.done} trên ${progress.total} tin.` : "Đang tải bài và ảnh."}
      </p>
      <progress
        aria-label="Tiến độ viết"
        value={progress ? progress.done : undefined}
        max={progress?.total}
        className="mt-3 h-2 w-full max-w-md appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-good [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-good"
      />
      <div className="mt-5">
        <Button disabled={busy} onClick={() => void run(() => cards.today(true), setToday)}>
          Xem ngay bằng chữ gốc
        </Button>
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
    </div>
  );
}

function Hello() {
  return (
    <>
      <div data-kind="tool" className="mt-5 rounded-card bg-kind-deep p-6 text-white @xl:p-9">
        <h2 className="max-w-[24ch] text-2xl leading-[1.18] font-extrabold tracking-[-0.03em] @xl:text-4xl">
          Mỗi ngày 25 tin AI, chọn cho riêng bạn
        </h2>
        <p className="mt-3">
          Trước hết, cho Pertune biết bạn cần gì, mất khoảng 2 phút. Câu trả lời chỉ nằm trên máy này.
        </p>
        <div className="mt-6">
          <a
            href="#/welcome"
            className="inline-block rounded-lg bg-white px-4 py-2.5 font-semibold text-kind-deep transition-colors hover:bg-white/90"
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
