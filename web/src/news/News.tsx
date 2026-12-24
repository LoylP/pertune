import { useCallback, useEffect, useRef, useState } from "react";

import { news, type NewsItem, type Source } from "../api/news";
import { NoSession } from "../NoSession";
import { Button, Field, Problem } from "../ui";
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
        <h1 className="text-2xl font-semibold">Tin mới</h1>
        <NoSession />
      </>
    );
  }

  const filtered = source !== "" || search.trim() !== "";
  const days = [...Map.groupBy(items ?? [], (item) => dayName(item.published_at))];
  return (
    <>
      <h1 className="text-2xl font-semibold">Tin mới</h1>
      <Progress id="news" state={state} action="Lấy tin ngay" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Field
          label="Tìm trong tin"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className="block text-base">
          Nguồn
          <select
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className="mt-1 block w-full rounded border border-field bg-paper px-3 py-1.5"
          >
            <option value="">Tất cả</option>
            {sources.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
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
        <section key={day} aria-label={day} className="mt-10">
          <h2 className="border-b border-ink pb-1 text-base font-semibold">{day}</h2>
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
    <li className="border-b border-rule py-4 wrap-anywhere">
      <a
        href={item.link}
        target="_blank"
        rel="noreferrer"
        className="font-semibold underline-offset-4 hover:underline"
      >
        {item.title}
      </a>
      {item.excerpt && <p className="mt-1 line-clamp-3 text-base">{item.excerpt}</p>}
      <p className="mt-1 text-base text-muted">
        {item.sources.join(", ")} · {item.dated ? "" : "thấy lúc "}
        {time(item.published_at)}
      </p>
    </li>
  );
}
