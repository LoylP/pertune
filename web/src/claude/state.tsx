import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { assist, type ClaudeState, type Match, type NewsHelp, type Preview, type Run, type Wish } from "../api/assist";
import type { Result } from "../api/client";
import { t } from "../language";
import { route } from "../route";
import { useWork } from "../work/state";
import { explainWork } from "../work/text";

const LOOK_AGAIN_MS = 1000;
const WHILE_WATCHING_MS = 500;
const PREVIEW_AFTER_MS = 250;

type State = {
  /** Undefined until the backend has answered. */
  claude: ClaudeState | undefined;
  setClaude: (claude: ClaudeState) => void;
  /** On, signed in, and allowed to be used. */
  usable: boolean;
  refresh: (again?: boolean) => Promise<void>;
  news: NewsHelp | undefined;
  running: Run[];
  /** Goes up when something has ended, so that every page looks again. */
  ended: number;
  /** Sends what the preview showed. The answer is what went wrong. */
  send: (wish: Wish, seal: string) => Promise<string | undefined>;
  stop: (run: Run) => Promise<void>;
  /** While a page shows this run, no message says that it has ended. */
  watch: (key: string) => () => void;
};

const Context = createContext<State | null>(null);

export function useAssist(): State {
  const state = useContext(Context);
  if (!state) throw new Error("Only inside AssistProvider");
  return state;
}

export const keyOf = ({ job, subject }: Pick<Run, "job" | "subject">) => `${job}/${subject}`;

/** What Claude Code is doing, wherever the user is in the app. */
export function AssistProvider({ children }: { children: ReactNode }) {
  const { view, online, say, setOpen } = useWork();
  const [claude, setClaude] = useState<ClaudeState>();
  const [news, setNews] = useState<NewsHelp>();
  const [running, setRunning] = useState<Run[]>([]);
  const [ended, setEnded] = useState(0);
  const watched = useRef(new Map<string, number>());

  const refresh = useCallback(async (again = false) => {
    const { data } = await assist.claude(again);
    if (data) setClaude(data);
  }, []);

  useEffect(() => {
    if (!online) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void refresh();
    // After a reload, something may still be going on.
    void assist.runs().then(({ data }) => data && setRunning(data.filter(isRunning)));
    const look = () => void refresh();
    window.addEventListener("focus", look);
    return () => window.removeEventListener("focus", look);
  }, [online, refresh, ended]);

  useEffect(() => {
    if (online) void assist.news().then(({ data }) => data && setNews(data));
  }, [online, view, ended]);

  const tell = useCallback(
    (run: Run & { found: number; title: string }) => {
      if (run.state === "stopped" || watched.current.has(keyOf(run))) return;
      const see = {
        name: t("Xem"),
        run: () => {
          if (run.job === "solve") setOpen({ kind: "task", id: run.subject, ways: true });
          else route.go(run.job === "split" ? `#/notes/${run.subject}` : "#/news");
        },
      };
      if (run.state !== "done") return say(t("Claude chưa làm xong. {0}", explainWork(run.problem ?? "")), [see], true);
      const done = {
        split: t("Claude đã tách xong ghi chú"),
        news: t("Claude đã đọc xong bản tin"),
        solve: t("Claude đã trả lời cho “{0}”", run.title),
      };
      say(done[run.job], [see]);
    },
    [say, setOpen],
  );

  useEffect(() => {
    if (running.length === 0) return;
    const timer = setInterval(
      () =>
        void assist.runs().then(({ data }) => {
          if (!data) return;
          const over = data.filter((run) => !isRunning(run) && running.some(({ id }) => id === run.id));
          setRunning(data.filter(isRunning));
          if (over.length === 0) return;
          setEnded((count) => count + 1);
          over.forEach(tell);
        }),
      LOOK_AGAIN_MS,
    );
    return () => clearInterval(timer);
  }, [running, tell]);

  const send = useCallback(async (wish: Wish, seal: string) => {
    const { data, problem } = await assist.send(wish, seal);
    if (data) setRunning((before) => [...before, data]);
    return problem;
  }, []);

  const stop = useCallback(
    async (run: Run) => {
      const { problem } = await assist.stop(run.id);
      if (problem !== undefined) return say(explainWork(problem), [], true);
      setRunning((before) => before.filter(({ id }) => id !== run.id));
      setEnded((count) => count + 1);
    },
    [say],
  );

  const watch = useCallback((key: string) => {
    const known = watched.current;
    known.set(key, (known.get(key) ?? 0) + 1);
    return () => {
      const left = (known.get(key) ?? 1) - 1;
      if (left > 0) known.set(key, left);
      else known.delete(key);
    };
  }, []);

  const usable = claude !== undefined && claude.on && claude.ai_on && claude.problem === null;
  const state = useMemo(
    () => ({ claude, setClaude, usable, refresh, news, running, ended, send, stop, watch }),
    [claude, usable, refresh, news, running, ended, send, stop, watch],
  );
  return <Context value={state}>{children}</Context>;
}

const isRunning = ({ state }: Run) => state === "running";

/** What came back about one thing. Looks often while Claude is still writing. */
export function useHelp<T extends { run: Run | null }>(ask: () => Promise<Result<T>>, key: string) {
  const { view } = useWork();
  const { ended, running, watch } = useAssist();
  const [data, setData] = useState<T>();
  const [problem, setProblem] = useState<string>();
  const [turn, setTurn] = useState(0);
  const latest = useRef(ask);
  useEffect(() => {
    latest.current = ask;
  });
  const going = data?.run?.state === "running";
  // One may have been started from another window.
  const started = running.map(({ id }) => id).join();

  useEffect(() => watch(key), [watch, key]);
  useEffect(() => {
    let here = true;
    const look = () =>
      void latest.current().then((result) => {
        if (!here) return;
        setProblem(result.problem);
        if (result.data) setData(result.data);
      });
    look();
    const timer = going ? setInterval(look, WHILE_WATCHING_MS) : undefined;
    return () => {
      here = false;
      clearInterval(timer);
    };
  }, [key, view, ended, started, turn, going]);

  return { data, problem, reload: useCallback(() => setTurn((before) => before + 1), []) };
}

/** What a press would send. Undefined while that is not known for the wish as it is now. */
export function usePreview(wish: Wish | null) {
  const { ended } = useAssist();
  const { view } = useWork();
  const asked = wish ? JSON.stringify(wish) : "";
  const [found, setFound] = useState<{ asked: string; preview?: Preview; problem?: string }>();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!asked) return;
    let here = true;
    const timer = setTimeout(
      () =>
        void assist.preview(JSON.parse(asked) as Wish).then((result) => {
          if (here) setFound({ asked, preview: result.data, problem: result.problem });
        }),
      PREVIEW_AFTER_MS,
    );
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [asked, view, ended, turn]);
  const now = found?.asked === asked;
  return {
    preview: now ? found.preview : undefined,
    /** The numbers may still be those of a moment ago. */
    shown: found?.preview,
    problem: now ? found.problem : undefined,
    again: useCallback(() => setTurn((before) => before + 1), []),
  };
}

/** The open suggestion from the news for this task. */
export const matchFor = (news: NewsHelp | undefined, task: number): Match | undefined =>
  news?.matches.find((match) => match.task === task && match.state === "new");
