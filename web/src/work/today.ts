import type { Block, Task, Work } from "../api/work";
import { nextBlock } from "./state";
import { USUAL_MINUTES } from "./text";

export type Timed = { task: Task; block: Block };
export type Day = {
  /** The one thing to do now. */
  next: Timed | undefined;
  morning: Timed[];
  afternoon: Timed[];
  evening: Timed[];
  /** For today, without a time. */
  loose: Task[];
  /** Waiting for someone, and today is the day to ask again. */
  ask: Task[];
  /** Not done on an earlier day, and not talked about today. */
  leftover: Task[];
  left: number;
};

const EMPTY: Day = { next: undefined, morning: [], afternoon: [], evening: [], loose: [], ask: [], leftover: [], left: 0 };
const NOON = 12 * 60;
const EVENING = 17 * 60;

/** Sorts what the backend sent into the parts of the page. */
export function dayOf(view: Work): Day {
  const { today, minute } = view;
  const day: Day = { ...EMPTY, morning: [], afternoon: [], evening: [], loose: [], ask: [], leftover: [] };
  const timed: Timed[] = [];
  for (const task of view.tasks) {
    const open = task.status === "todo" || task.status === "doing";
    if (view.leftovers.includes(task.id)) {
      day.leftover.push(task);
      continue;
    }
    if (task.status === "waiting") {
      if (task.ask_on && task.ask_on <= today) day.ask.push(task);
      continue;
    }
    const block = view.blocks
      .filter((one) => one.task_id === task.id && one.day === today)
      .sort((a, b) => a.start - b.start)[0];
    if (block) timed.push({ task, block });
    else if (open ? isFor(today, task) && !nextBlock(view, task.id) : doneToday(task, today)) day.loose.push(task);
    else continue;
    day.left += open ? 1 : 0;
  }
  timed.sort((a, b) => a.block.start - b.block.start);
  day.next = timed.find(
    ({ task, block }) =>
      (task.status === "todo" || task.status === "doing") && block.accepted && block.start + block.minutes > minute,
  );
  for (const one of timed) {
    if (one === day.next) continue;
    const { start } = one.block;
    (start < NOON ? day.morning : start < EVENING ? day.afternoon : day.evening).push(one);
  }
  return day;
}

const isFor = (today: string, task: Task) =>
  (task.day !== null && task.day <= today) || (task.due !== null && task.due <= today);

const doneToday = (task: Task, today: string) => {
  if (task.status !== "done" || task.done_at === null) return false;
  const at = new Date(task.done_at * 1000);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 10) === today;
};

export const leftToday = (view: Work): number => {
  const { left, leftover, ask } = dayOf(view);
  return left + leftover.length + ask.length;
};

/** Minutes the tasks without a time still need. */
export const needed = (tasks: Task[]): number =>
  tasks.reduce((sum, task) => sum + (task.status === "done" ? 0 : (task.minutes ?? USUAL_MINUTES)), 0);
