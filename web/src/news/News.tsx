import { useCallback, useEffect, useRef, useState } from "react";

import { route } from "#host";
import { type Card, cards, type Kind } from "../api/cards";
import { news, type NewsItem, type Source } from "../api/news";
import { Detail } from "../cards/Detail";
import { KIND_IDS, KINDS } from "../cards/text";
import type { OpenCard } from "../cards/useOpenCard";
import { Head } from "../Head";
import { t } from "../language";
import { NoSession } from "../NoSession";
import { BOX, Button, Chip, Problem, SHEET, SIDE_ITEM } from "../ui";
import { Progress } from "./Progress";
import { NewsRows } from "./Rows";
import { dayName, explain, sourceName } from "./text";
import { lastEnd, usePipelines } from "./usePipelines";

export function News({ address }: { address: string }) {
  const state = usePipelines();
  const [items, setItems] = useState<NewsItem[]>();
  const [more, setMore] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sources, setSources] = useState<Source[]>([]);
  const [source, setSource] = useState("");
  const [kind, setKind] = useState<Kind>();
  const [search, setSearch] = useState("");
  // Answers may arrive out of order; an older one must not replace a newer one.
  const latest = useRef(0);
  const ended = lastEnd(state.get("news")) + lastEnd(state.get("pages")) + lastEnd(state.get("cards"));

  const load = useCallback(
    async (skip: number) => {
      const mine = ++latest.current;
      const result = await news.list({ source: source || undefined, kind, search, skip });
      if (mine !== latest.current) return;
      setProblem(result.problem);
      if (!result.data) return;
      const { items: found, more: rest } = result.data;
      setItems((current) => (skip ? [...(current ?? []), ...found] : found));
      setMore(rest);
    },
    [source, kind, search],
  );

  useEffect(() => {
    // Wait for a pause in typing.
    const timer = setTimeout(() => void load(0), search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [load, search, ended]);

  useEffect(() => {
    void news.sources().then((result) => setSources(result.data?.filter(({ enabled }) => enabled) ?? []));
  }, []);

  const open = useOpenArticle(address, items ?? []);
  const title = t("Tin mới");
  if (problem === "no-session") {
    return (
      <>
        <Head title={title} />
        <NoSession />
      </>
    );
  }

  const filtered = source !== "" || kind !== undefined || search.trim() !== "";
  const days = [...Map.groupBy(items ?? [], (item) => dayName(item.published_at))];
  const choices = [{ id: "", name: t("Mọi nguồn") }, ...sources.map(({ id, name }) => ({ id, name: sourceName(name) }))];
  return (
    <>
      <Head title={title} note={t("Mọi tin từ các nguồn đang bật. Bấm vào để đọc ngay ở đây.")}>
        <input
          type="search"
          aria-label={t("Tìm trong tin")}
          placeholder={t("Tìm trong tin")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-56 min-w-0 rounded-xl border border-field bg-paper px-3 py-2 text-sm placeholder:text-muted max-sm:w-full"
        />
      </Head>
      <Progress id="news" state={state} action={t("Lấy tin ngay")} />
      <div className="mt-5 grid items-start gap-x-6 @4xl:grid-cols-[14rem_minmax(0,1fr)]">
        <div role="group" aria-label={t("Lọc theo nguồn")} className="sticky top-4 grid gap-0.5 max-h-[calc(100dvh-2rem)] overflow-y-auto p-0.5 @max-4xl:hidden">
          {choices.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)} className={SIDE_ITEM}>
              {name}
            </button>
          ))}
        </div>
        <div className="min-w-0">
          <label className="mb-3 block text-sm font-semibold @4xl:hidden">
            {t("Nguồn")}
            <select value={source} onChange={(event) => setSource(event.target.value)} className={BOX}>
              {choices.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div role="group" aria-label={t("Loại tin")} className="flex flex-wrap gap-2">
            <Chip on={!kind} onClick={() => setKind(undefined)}>
              {t("Tất cả")}
            </Chip>
            {KIND_IDS.map((id) => (
              <Chip key={id} kind={id} on={kind === id} onClick={() => setKind(kind === id ? undefined : id)}>
                {t(KINDS[id])}
              </Chip>
            ))}
          </div>
          {(problem ?? open.problem) && <Problem>{explain(problem ?? open.problem ?? "")}</Problem>}
          {items?.length === 0 && (
            <p className={`mt-3.5 ${SHEET}`}>
              {filtered
                ? t("Không có tin nào khớp.")
                : t("Chưa có tin nào. Bấm Lấy tin ngay để tải từ các nguồn đang bật.")}
            </p>
          )}
          {days.map(([day, list]) => (
            <section key={day} aria-label={day} className={`mt-3.5 ${SHEET}`}>
              <h2 className="mb-1 text-xl font-extrabold tracking-[-0.02em]">{day}</h2>
              <NewsRows items={list} open={(item) => void open.go(item.link)} />
            </section>
          ))}
          {more && (
            <div className="mt-5">
              <Button onClick={() => void load(items?.length ?? 0)}>{t("Xem thêm")}</Button>
            </div>
          )}
        </div>
      </div>
      <Detail open={open} update={open.update} />
    </>
  );
}

/** Like useOpenCard, but news without a card gets one when it is opened. */
function useOpenArticle(address: string, items: NewsItem[]) {
  const [card, setCard] = useState<Card>();
  const [problem, setProblem] = useState<string>();
  const wanted = new URLSearchParams(address.split("?")[1]).get("link");
  const cameFromHere = useRef(false);
  const last = useRef<string>(undefined);
  const shown = wanted && card?.link === wanted ? card : undefined;

  useEffect(() => {
    if (wanted) {
      last.current = wanted;
      void cards.open(wanted).then((result) => {
        setProblem(result.problem === "card-missing" ? undefined : result.problem);
        setCard(result.data);
      });
    } else if (last.current) {
      // Closed: go on from the row of the news that was read last.
      document.querySelector<HTMLElement>(`[data-link="${CSS.escape(last.current)}"]`)?.focus();
      last.current = undefined;
    }
  }, [wanted]);

  const at = items.findIndex(({ link }) => link === wanted);
  const place = (link: string) => `#/news?link=${encodeURIComponent(link)}`;
  const move = (to: NewsItem | undefined) => to && (() => route.replace(place(to.link)));
  const open: OpenCard = {
    card: shown,
    onOpen: () => {},
    close: () => {
      if (cameFromHere.current) route.back();
      else route.replace("#/news");
      cameFromHere.current = false;
    },
    previous: at > 0 ? move(items[at - 1]) : undefined,
    next: at >= 0 ? move(items[at + 1]) : undefined,
  };
  return {
    ...open,
    problem,
    update: setCard,
    go: (link: string) => {
      cameFromHere.current = true;
      route.go(place(link));
    },
  };
}
