import { useCallback, useEffect, useRef, useState } from "react";

import { news, type NewsItem, type Source } from "../api/news";
import { NoSession } from "../NoSession";
import { Button, Field, Problem, Select, SHEET, Title } from "../ui";
import { Progress } from "./Progress";
import { dayName, explain, time } from "./text";
import { lastEnd, usePipelines } from "./usePipelines";

export function News() {
  const state = usePipelines();
  const [items, setItems] = useState<NewsItem[]>();
  const [more, setMore] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sources, setSources] = useState<Source[]>([]);
  const [source, setSource] = useState("");
  const [search, setSearch] = useState("");
  // Answers may arrive out of order; an older one must not replace a newer one.
  const latest = useRef(0);
  const ended = lastEnd(state.get("news"));

  const load = useCallback(
    async (skip: number) => {
      const mine = ++latest.current;
      const result = await news.list({ source: source || undefined, search, skip });
      if (mine !== latest.current) return;
      setProblem(result.problem);
      if (!result.data) return;
      const { items: found, more: rest } = result.data;
      setItems((current) => (skip ? [...(current ?? []), ...found] : found));
      setMore(rest);
    },
    [source, search],
  );

  useEffect(() => {
    // Wait for a pause in typing.
    const timer = setTimeout(() => void load(0), search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [load, search, ended]);

  useEffect(() => {
    void news.sources().then((result) => setSources(result.data ?? []));
  }, []);

  if (problem === "no-session") {
    return (
      <>
        <Title>Tin mới</Title>
        <NoSession />
      </>
    );
  }

  const filtered = source !== "" || search.trim() !== "";
  const days = [...Map.groupBy(items ?? [], (item) => dayName(item.published_at))];
  return (
    <>
      <Title>Tin mới</Title>
      <Progress id="news" state={state} action="Lấy tin ngay" />
      <div className="mt-6 grid gap-4 @xl:grid-cols-[minmax(0,1fr)_16rem]">
        <Field
          label="Tìm trong tin"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select label="Nguồn" value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="">Tất cả</option>
          {sources.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
      </div>
      {problem && <Problem>{explain(problem)}</Problem>}
      {items?.length === 0 && (
        <p className="mt-8">
          {filtered
            ? "Không có tin nào khớp."
            : "Chưa có tin nào. Bấm Lấy tin ngay để tải từ các nguồn đang bật."}
        </p>
      )}
      {days.map(([day, list]) => (
        <section key={day} aria-label={day} className={`mt-3.5 ${SHEET}`}>
          <h2 className="text-xl font-extrabold tracking-[-0.02em]">{day}</h2>
          <ul>
            {list.map((item) => (
              <Item key={item.link} item={item} />
            ))}
          </ul>
        </section>
      ))}
      {more && (
        <div className="mt-6">
          <Button onClick={() => void load(items?.length ?? 0)}>Xem thêm</Button>
        </div>
      )}
    </>
  );
}

function Item({ item }: { item: NewsItem }) {
  return (
    <li className="grid gap-x-5 border-b border-rule py-4 wrap-anywhere last:border-0 last:pb-0 @xl:grid-cols-[4rem_minmax(0,1fr)]">
      <p className="pt-0.5 text-sm text-muted tabular-nums">
        {time(item.published_at)}
      </p>
      <div>
      <a
        href={item.link}
        target="_blank"
        rel="noreferrer"
        className="font-semibold underline-offset-4 hover:underline"
      >
        {item.title}
      </a>
      {item.excerpt && <p className="mt-1 line-clamp-2 text-[0.9375rem]">{item.excerpt}</p>}
      <p className="mt-1 text-sm text-muted">
        {item.sources.join(", ")}
        {!item.dated && ", nguồn không ghi giờ đăng"}
      </p>
      </div>
    </li>
  );
}
