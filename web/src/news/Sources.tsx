import { type FormEvent, useEffect, useState } from "react";

import { type Found, type FoundFeed, news, type Source } from "../api/news";
import { Button, Check, Field, Link, Problem, Section } from "../ui";
import { useAction } from "../useAction";
import { explain } from "./text";

type Update = (sources: Source[]) => void;

export function SourcesPage() {
  const [sources, setSources] = useState<Source[]>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    void news.sources().then((result) => {
      setProblem(result.problem);
      if (result.data) setSources(result.data);
    });
  }, []);

  const own = sources?.filter((source) => source.own) ?? [];
  const known = sources?.filter((source) => !source.own) ?? [];
  return (
    <>
      <Link href="#/settings">Settings</Link>
      <h1 className="mt-4 text-2xl font-semibold">Nguồn tin</h1>
      {problem && <Problem>{explain(problem)}</Problem>}
      {sources && (
        <>
          <AddSource sources={sources} update={setSources} />
          {own.length > 0 && <List id="own" title="Bạn đã thêm" sources={own} update={setSources} />}
          <List id="known" title="Có sẵn" sources={known} update={setSources} />
        </>
      )}
    </>
  );
}

function AddSource({ sources, update }: { sources: Source[]; update: Update }) {
  const { busy, problem, run } = useAction();
  const [found, setFound] = useState<Found>();

  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget).get("address"));
    setFound(undefined);
    void run(() => news.find(address), setFound);
  }

  return (
    <Section id="add" title="Thêm nguồn">
      <form onSubmit={find} className="mt-2">
        <Field
          label="Địa chỉ trang web, RSS hoặc repo GitHub"
          name="address"
          placeholder="https://"
          autoComplete="off"
          spellCheck={false}
          required
        />
        <p className="mt-2 text-base text-muted">
          Trang đó sẽ thấy địa chỉ mạng của máy bạn, như khi bạn mở bằng trình duyệt. Đừng dán link
          RSS riêng có mã bí mật.
        </p>
        <div className="mt-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Đang tìm…" : "Tìm nguồn"}
          </Button>
        </div>
      </form>
      {problem && <Problem>{explain(problem)}</Problem>}
      {found?.failure && <Problem>{explain(found.failure)}</Problem>}
      {found?.feeds.map((feed) => (
        <Preview
          key={feed.url}
          feed={feed}
          known={sources.some((source) => source.url === feed.url)}
          update={update}
        />
      ))}
    </Section>
  );
}

function Preview({ feed, known, update }: { feed: FoundFeed; known: boolean; update: Update }) {
  const { busy, problem, run } = useAction();
  const host = new URL(feed.url).host;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    void run(() => news.addSource({ name, url: feed.url }), update);
  }

  return (
    <section aria-label={feed.title || host} className="mt-6 border-l-2 border-ink pl-4 text-base">
      <p className="font-semibold wrap-anywhere">{feed.title || host}</p>
      <p className="wrap-anywhere text-muted">{feed.url}</p>
      {feed.newest.length === 0 ? (
        <p className="mt-2">Nguồn này chưa có tin nào.</p>
      ) : (
        <ul className="mt-2 list-disc pl-5">
          {feed.newest.map((item) => (
            <li key={item.link} className="wrap-anywhere">
              {item.title}
            </li>
          ))}
        </ul>
      )}
      {known ? (
        <p className="mt-3" role="status">
          Đã có trong danh sách.
        </p>
      ) : (
        <form onSubmit={save} className="mt-3 flex items-end gap-3">
          <Field
            label="Tên hiển thị"
            name="name"
            defaultValue={(feed.title || host).slice(0, 60)}
            maxLength={60}
            required
          />
          <Button type="submit" disabled={busy}>
            Thêm nguồn này
          </Button>
        </form>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </section>
  );
}

function List(props: { id: string; title: string; sources: Source[]; update: Update }) {
  return (
    <Section id={props.id} title={props.title}>
      <ul className="mt-2" aria-label={props.title}>
        {props.sources.map((source) => (
          <Row key={source.id} source={source} update={props.update} />
        ))}
      </ul>
    </Section>
  );
}

function Row({ source, update }: { source: Source; update: Update }) {
  const { busy, problem, run } = useAction();
  const [open, setOpen] = useState<"words" | "delete">();

  function saveWords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const words = String(new FormData(event.currentTarget).get("words"))
      .split(",")
      .map((word) => word.trim())
      .filter((word) => word !== "");
    void run(
      () => news.changeSource(source.id, { words }),
      (sources) => {
        setOpen(undefined);
        update(sources);
      },
    );
  }

  return (
    <li className="border-b border-rule py-3 text-base wrap-anywhere" aria-label={source.name}>
      <div className="flex items-baseline justify-between gap-4">
        <Check
          label={source.name}
          checked={source.enabled}
          disabled={busy}
          onChange={(event) => {
            const enabled = event.target.checked;
            void run(() => news.changeSource(source.id, { enabled }), update);
          }}
        />
        <span className="flex shrink-0 gap-3">
          <TextButton onClick={() => setOpen(open === "words" ? undefined : "words")} aria-expanded={open === "words"}>
            Từ khoá
          </TextButton>
          {source.own && (
            <TextButton onClick={() => setOpen(open === "delete" ? undefined : "delete")} aria-expanded={open === "delete"}>
              Xoá
            </TextButton>
          )}
        </span>
      </div>
      <p className="pl-6 text-muted">
        {source.kind === "feed" ? source.url.replace("https://", "") : "news.ycombinator.com"}
      </p>
      {source.words.length > 0 && open !== "words" && (
        <p className="line-clamp-1 pl-6 text-muted">Chỉ lấy tin có: {source.words.join(", ")}</p>
      )}
      {source.enabled && source.problem && (
        <p className="pl-6 text-alert">{explain(source.problem)}</p>
      )}
      {open === "words" && (
        <form onSubmit={saveWords} className="mt-2 pl-6">
          <Field
            label="Chỉ lấy tin có một trong các từ này, cách nhau bằng dấu phẩy. Để trống là lấy hết"
            name="words"
            defaultValue={source.words.join(", ")}
            autoFocus
          />
          <div className="mt-2 flex gap-3">
            <Button type="submit" disabled={busy}>
              Lưu
            </Button>
            <Button onClick={() => setOpen(undefined)}>Thôi</Button>
          </div>
        </form>
      )}
      {open === "delete" && (
        <div className="mt-2 flex flex-wrap items-center gap-3 pl-6">
          Xoá nguồn này và tin chỉ có ở nguồn này?
          <Button
            disabled={busy}
            onClick={() => void run(() => news.removeSource(source.id), update)}
          >
            Xoá nguồn
          </Button>
          <Button onClick={() => setOpen(undefined)}>Giữ lại</Button>
        </div>
      )}
      {problem && <Problem>{explain(problem)}</Problem>}
    </li>
  );
}

function TextButton(props: React.ComponentProps<"button">) {
  return (
    <button type="button" {...props} className="cursor-pointer underline underline-offset-4" />
  );
}
