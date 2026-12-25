import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import type { Result } from "../api/client";
import { type Block, type Done, type Task, type Work, work } from "../api/work";
import { t } from "../language";
import { explainWork } from "./text";
import { addDays, guessToday, monday } from "./time";

const DAYS = 42;
const CLOCK_MS = 60_000;

export type Action = { name: string; run: () => void };
export type Message = { text: string; actions: Action[]; bad?: boolean };
/** What stands open on top of the page. */
export type Open =
  /** `ways`: at once on how to solve it. */
  | { kind: "task"; id: number; ways?: boolean }
  /** A suggestion from the news. */
  | { kind: "match"; id: number }
  | { kind: "block"; id: number }
  | { kind: "place"; task: number }
  | { kind: "meeting"; id: number; day: string }
  | { kind: "fixed" }
  | null;

export type State = {
  view: Work | undefined;
  problem: string | undefined;
  /** False while the program behind the page does not answer. */
  online: boolean;
  open: Open;
  setOpen: (open: Open) => void;
  capture: { on: boolean; note: boolean };
  setCapture: (capture: { on: boolean; note: boolean }) => void;
  message: Message | undefined;
  say: (text: string, actions?: Action[], bad?: boolean) => void;
  hush: () => void;
  reload: () => Promise<Work | undefined>;
  /** Makes sure that this day has been loaded. */
  show: (day: string) => void;
  /**
   * Does one thing, loads everything again and says what happened. Every action can be undone
   * from there. Undefined when it was refused.
   */
  act: (request: Promise<Result<Done>>, tell?: (done: Done, view: Work | undefined) => Told) => Promise<Done | undefined>;
  undo: () => void;
};
type Told = { text: string; actions?: Action[] } | undefined;

const Context = createContext<State | null>(null);

export function useWork(): State {
  const state = useContext(Context);
  if (!state) throw new Error("Only inside WorkProvider");
  return state;
}

/** The first day to ask for. This week stays in view, unless the user looks further away. */
function start(day: string): string {
  const here = monday(guessToday());
  return day >= here && day < addDays(here, DAYS - 6) ? here : monday(day);
}

export function WorkProvider({ online, children }: { online: boolean; children: ReactNode }) {
  const [view, setView] = useState<Work>();
  const [problem, setProblem] = useState<string>();
  const [first, setFirst] = useState(() => start(guessToday()));
  const [open, setOpen] = useState<Open>(null);
  const [capture, setCapture] = useState({ on: false, note: false });
  const [message, setMessage] = useState<Message>();
  // Newest last. Undoing takes them back one by one.
  const changes = useRef<number[]>([]);
  const asked = useRef(0);

  const reload = useCallback(async () => {
    const turn = ++asked.current;
    const result = await work.look(first, DAYS);
    // A later question has a newer answer.
    if (turn === asked.current) {
      setProblem(result.problem);
      if (result.data) setView(result.data);
    }
    return result.data;
  }, [first]);

  useEffect(() => {
    if (!online) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void reload();
    const look = () => void reload();
    const timer = setInterval(look, CLOCK_MS);
    window.addEventListener("focus", look);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", look);
    };
  }, [online, reload]);

  const say = useCallback(
    (text: string, actions: Action[] = [], bad = false) => setMessage({ text, actions, bad }),
    [],
  );
  const hush = useCallback(() => setMessage(undefined), []);

  const undoOne = useCallback(
    async (change: number) => {
      changes.current = changes.current.filter((known) => known !== change);
      const result = await work.undo(change);
      if (result.problem === undefined) say(t("Đã hoàn tác"));
      else say(explainWork(result.problem), [], true);
      await reload();
    },
    [reload, say],
  );

  const undo = useCallback(() => {
    const last = changes.current.at(-1);
    if (last !== undefined) void undoOne(last);
  }, [undoOne]);

  const act = useCallback<State["act"]>(
    async (request, tell) => {
      const { data: done, problem } = await request;
      if (problem !== undefined) {
        say(explainWork(problem), [], true);
        await reload();
        return undefined;
      }
      const { change } = done;
      if (change !== null) changes.current = [...changes.current.slice(-50), change];
      const told = tell?.(done, await reload());
      if (told) {
        const back = change === null ? [] : [{ name: t("Hoàn tác"), run: () => void undoOne(change) }];
        say(told.text, [...(told.actions ?? []), ...back]);
      }
      return done;
    },
    [reload, say, undoOne],
  );

  const show = useCallback((day: string) => setFirst(start(day)), []);

  const state = useMemo(
    () => ({ view, problem, online, open, setOpen, capture, setCapture, message, say, hush, reload, show, act, undo }),
    [view, problem, online, open, capture, message, say, hush, reload, show, act, undo],
  );
  return <Context value={state}>{children}</Context>;
}

// Looking things up in the view

export const taskOf = (view: Work | undefined, id: number): Task | undefined =>
  view?.tasks.find((task) => task.id === id);

export const blockOf = (view: Work | undefined, id: number | undefined): Block | undefined =>
  view?.blocks.find((block) => block.id === id);

/** The next time for this task, from today on. */
export const nextBlock = (view: Work, task: number): Block | undefined =>
  view.blocks
    .filter((block) => block.task_id === task && block.day >= view.today)
    .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start)[0];

export const proposals = (view: Work): Block[] => view.blocks.filter((block) => !block.accepted);

/** How many tasks have a proposed time. A long task may have several. */
export const proposedTasks = (view: Work): number => new Set(proposals(view).map((block) => block.task_id)).size;
