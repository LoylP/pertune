import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import { type Block, type Work, work } from "../api/work";
import { t } from "../language";
import { blockOf, taskOf, useWork } from "../work/state";
import { addDays, clock, dayTitle, onDay, weekday } from "../work/time";
import { type Move, placed, type Placed, range, STEP } from "./place";

const DRAG_FROM_PX = 5;
/** Several arrow keys in a row become one change. */
const KEYS_MS = 250;
const DAY = 24 * 60;

type Props = {
  days: string[];
  /** Of one hour, in pixels. */
  height: number;
  /** On a phone a week shows one day at a time. */
  shown: string;
  week?: boolean;
};

/** The hours of one day or a week. Blocks move by dragging and with the arrow keys. */
export function HourGrid({ days, height, shown, week = false }: Props) {
  const { view, act, setOpen, online } = useWork();
  const [drag, setDrag] = useState<Move>();
  // Where a block stands until the answer comes.
  const [moved, setMoved] = useState<Move>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const focused = useRef<number>(undefined);
  const wasDragged = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);
  // In another column it is a new element, and the arrow keys have to keep working.
  useLayoutEffect(() => {
    if (focused.current === undefined) return;
    const element = document.querySelector<HTMLElement>(`[data-block="${focused.current}"] .hold`);
    if (element && element !== document.activeElement) element.focus({ preventScroll: true });
  }, [moved]);

  if (!view) return null;
  const { today, minute } = view;
  const [from, to] = range(view, days, drag);
  const top = (at: number) => ((at - from) / 60) * height;

  const save = async (block: Block, move: Move) => {
    const due = taskOf(view, block.task_id)?.due;
    await act(work.place(block.task_id, move.day, move.start, block.id), (done, now) => {
      const again = done.blocks.length > 1;
      if (due && move.day > due) return { text: t("Đã dời sang sau hạn, hạn là hết {0}", onDay(due, today)) };
      const other = again && now ? taskOf(now, blockOf(now, done.blocks[1])?.task_id ?? -1) : undefined;
      const text = t("Đã dời sang {0} lúc {1}", onDay(move.day, today), clock(move.start));
      return { text: other ? `${text}. ${t("“{0}” được xếp lại.", other.title)}` : text };
    });
    // A newer move may be waiting for its own answer.
    setMoved((now) => (now === move ? undefined : now));
  };

  function grab(event: PointerEvent, block: Block) {
    wasDragged.current = false;
    if (event.button || !online || taskOf(view, block.task_id)?.status === "done") return;
    // On a phone a finger scrolls the page. Only a proposal, which waits to be moved, follows it.
    if (event.pointerType === "touch" && block.accepted) return;
    const { clientX, clientY } = event;
    const scroll = window.scrollY;
    let at: Move | undefined;
    const move = (now: globalThis.PointerEvent) => {
      const down = now.clientY - clientY + window.scrollY - scroll;
      if (!at && Math.hypot(now.clientX - clientX, down) < DRAG_FROM_PX) return;
      wasDragged.current = true;
      const start = Math.round((block.start + (down / height) * 60) / STEP) * STEP;
      const column = document
        .elementsFromPoint(now.clientX, Math.max(1, now.clientY))
        .find((element) => element.matches("[data-day]"));
      const day = column?.getAttribute("data-day") ?? at?.day ?? block.day;
      at = { id: block.id, day, start: Math.max(0, Math.min(DAY - block.minutes, start)) };
      setDrag(at);
    };
    const stop = (keep: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape);
      setDrag(undefined);
      if (!keep || !at || (at.day === block.day && at.start === block.start)) return;
      focused.current = undefined;
      setMoved(at);
      void save(block, at);
    };
    const drop = () => stop(true);
    const cancel = () => stop(false);
    const escape = (key: globalThis.KeyboardEvent) => key.key === "Escape" && stop(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape);
  }

  function press(event: KeyboardEvent, block: Block) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      show(block);
      return;
    }
    const [side, down] =
      { ArrowUp: [0, -STEP], ArrowDown: [0, STEP], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key] ?? [];
    if (side === undefined || down === undefined || (side && !week) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (!online || taskOf(view, block.task_id)?.status === "done") return;
    const here = moved?.id === block.id ? moved : block;
    const next = {
      id: block.id,
      day: addDays(here.day, side),
      start: Math.max(0, Math.min(DAY - block.minutes, here.start + down)),
    };
    if (!days.includes(next.day)) return;
    focused.current = block.id;
    setMoved(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(block, next), KEYS_MS);
  }

  function show(block: Block) {
    const over = taskOf(view, block.task_id)?.status === "done";
    setOpen(over ? { kind: "task", id: block.task_id } : { kind: "block", id: block.id });
  }

  const box = (one: Placed): CSSProperties => ({
    top: top(one.start) + 1,
    height: Math.max((one.minutes / 60) * height, 28) - 3,
    ...(one.lanes > 1 && {
      left: `calc(${(one.lane / one.lanes) * 100}% + 3px)`,
      right: `calc(${(1 - (one.lane + 1) / one.lanes) * 100}% + 3px)`,
    }),
  });
  const lines = (minutes: number) => Math.max(1, Math.floor((Math.max((minutes / 60) * height, 28) - 13) / 19));

  function drawn(one: Placed) {
    const { start, minutes } = one;
    const count = lines(minutes);
    const times = t("{0} đến {1}", clock(start), clock(start + minutes));
    if (one.meeting) {
      const { fixed_id, title } = one.meeting;
      return (
        <button
          key={`m${fixed_id}`}
          type="button"
          className="bl meet"
          style={box(one)}
          onClick={() => setOpen({ kind: "meeting", id: fixed_id, day: one.day })}
        >
          <span className="t" style={{ WebkitLineClamp: count }}>
            {title}
          </span>
          <span className="sr"> {times}</span>
        </button>
      );
    }
    const { block } = one;
    const task = taskOf(view, block.task_id);
    const at = !week && count > 1;
    return (
      <div
        key={block.id}
        className={`bl ${block.accepted ? "mine" : "guess"} ${task?.status === "done" ? "isdone" : ""} ${drag?.id === block.id ? "opacity-40" : ""}`}
        style={box(one)}
        data-block={block.id}
        data-task={block.task_id}
        onPointerDown={(event) => grab(event, block)}
        onClick={() => !wasDragged.current && show(block)}
      >
        <div
          className="hold"
          role="button"
          tabIndex={0}
          aria-describedby="how"
          onKeyDown={(event) => press(event, block)}
          onFocus={() => (focused.current = block.id)}
          onBlur={() => (focused.current = undefined)}
        >
          {!block.accepted && <span className="sr">{t("Đề xuất:")} </span>}
          <span className="t" style={{ WebkitLineClamp: at && count > 2 ? count - 1 : count }}>
            {task?.title}
          </span>
          <span className={at ? "at" : "sr"}>
            {" "}
            {week && `${dayTitle(one.day, today)} `}
            {times}
          </span>
        </div>
      </div>
    );
  }

  const ghost = drag && blockOf(view, drag.id);
  const hours = Array.from({ length: (to - from) / 60 }, (_, at) => from + at * 60);
  const now = days.includes(today) && minute >= from && minute <= to;
  return (
    <div
      className={`hourgrid ${week ? "week" : ""}`}
      style={
        {
          "--h": `${height}px`,
          height: top(to),
          gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`,
        } as CSSProperties
      }
    >
      <div className="hours" aria-hidden="true">
        {hours.map(
          (hour) =>
            !(now && Math.abs(top(hour) - top(minute)) < 15) && (
              <span key={hour} style={{ top: top(hour) }}>
                {clock(hour)}
              </span>
            ),
        )}
        {now && (
          <b className="nowt" style={{ top: top(minute) }}>
            {clock(minute)}
          </b>
        )}
      </div>
      {days.map((day) => (
        <div
          key={day}
          className={`col ${day === shown ? "show" : ""} ${isOff(view, day) ? "off" : ""}`}
          data-day={day}
          role="group"
          aria-label={dayTitle(day, today)}
        >
          {placed(view, day, moved).map(drawn)}
          {ghost && drag.day === day && (
            <div
              className="bl drag"
              style={{ top: top(drag.start) + 1, height: Math.max((ghost.minutes / 60) * height, 28) - 3 }}
            >
              <span className="t" style={{ WebkitLineClamp: 1 }}>
                {taskOf(view, ghost.task_id)?.title}
              </span>
              <span className="at">{clock(drag.start)}</span>
            </div>
          )}
          {now && day === today && <div className="now" style={{ top: top(minute) }} />}
        </div>
      ))}
      <p id="how" className="sr">
        {t("Phím mũi tên đổi giờ. Enter mở để xem lý do hoặc bỏ giờ.")}
      </p>
    </div>
  );
}

const isOff = (view: Work, day: string) => !view.hours.days[weekday(day)];
