import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import { type Corrected, type Understood, work } from "../api/work";
import { useSend } from "../claude/parts";
import { useAssist } from "../claude/state";
import { daysToChoose } from "../calendar/selects";
import { SHORTCUT } from "../Frame";
import { number, t } from "../language";
import { route } from "../route";
import { Dialog } from "./Dialog";
import { type Choice, menuAt } from "./menu";
import { useWork } from "./state";
import { useFindTime } from "./TaskRow";
import { explainWork, isOpen, USUAL_MINUTES } from "./text";
import { clock, length, lengths, onDay } from "./time";
import { dayOf } from "./today";
import { useDraft } from "./useDraft";

const READ_AFTER_MS = 80;
// The same limit as in the backend. A longer text is not one task.
const NOTE_LENGTH = 140;
const HIGHEST_PX = 300;

/** One box for everything: a sentence becomes a task, anything longer a note. */
export function Capture() {
  const { view, capture, setCapture, setOpen, act, say, online } = useWork();
  const find = useFindTime();
  const { text, change, ready } = useDraft();
  const box = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(0);
  const [people, setPeople] = useState<string[]>([]);
  const [understood, setUnderstood] = useState<Understood>();
  const [corrected, setCorrected] = useState<Corrected>({});
  const [space, setSpace] = useState<number | null>(null);
  const [force, setForce] = useState<"task" | "note" | null>(capture.note ? "note" : null);
  const [picked, setPicked] = useState(0);
  // The menu for this text was closed with Escape.
  const [shut, setShut] = useState<string>();
  const [busy, setBusy] = useState(false);

  const empty = text.trim() === "";
  const note = force ? force === "note" : text.trim().length > NOTE_LENGTH || text.trim().includes("\n");
  // Only said, not sent, before the user presses.
  const { usable, send } = useAssist();
  const cost = useSend(note && !empty && usable ? { job: "split", text } : null);
  const split = usable && cost.enough && cost.problem === undefined;
  const names = [...people, ...(view?.tasks.filter(isOpen).map((task) => task.title) ?? [])];
  const menu = shut === text ? null : menuAt(text, cursor, names);

  useEffect(() => {
    void work.people().then(({ data }) => data && setPeople(data));
  }, []);

  useEffect(() => {
    if (empty || note) return;
    let here = true;
    const timer = setTimeout(
      () => void work.read(text).then(({ data }) => here && data && setUnderstood(data)),
      READ_AFTER_MS,
    );
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [text, empty, note]);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, HIGHEST_PX)}px`;
  }, [text, ready]);

  const close = () => setCapture({ on: false, note: false });
  const correct = (more: Corrected) => setCorrected({ ...corrected, ...more });

  function type(next: string, at: number) {
    change(next);
    setCursor(at);
    setPicked(0);
    if (next.trim() === "") {
      setCorrected({});
      setUnderstood(undefined);
      setForce(null);
    }
  }

  async function saveTask() {
    if (busy || empty || !online) return;
    setBusy(true);
    const done = await act(work.capture(text, corrected, space, force === "task"), (result, now) => {
      const block = now?.blocks.find(({ id }) => id === result.blocks[0]);
      if (!block || !now) return { text: t("Đã tạo việc, chưa tìm được giờ trống") };
      return {
        text: t("Đã tạo việc. Đề xuất {0} lúc {1}", onDay(block.day, now.today), clock(block.start)),
        actions: [
          { name: t("Nhận giờ"), run: () => void act(work.accept(result.blocks), () => ({ text: t("Đã nhận giờ") })) },
          { name: t("Lý do"), run: () => setOpen({ kind: "block", id: block.id }) },
        ],
      };
    });
    setBusy(false);
    if (!done) return;
    change("");
    close();
  }

  async function saveNote(look: boolean) {
    if (busy || empty || !online) return;
    setBusy(true);
    const seal = look && split ? cost.preview?.seal : undefined;
    const done = await act(work.keep(text), (result) => ({
      text: t("Đã cất vào Ghi chú"),
      actions: look ? [] : [{ name: t("Xem"), run: () => route.go(`#/notes/${result.note}`) }],
    }));
    setBusy(false);
    if (!done) return;
    if (seal && done.note !== null) {
      // The same letter as shown. When it cannot go, the note offers to try again.
      const wrong = await send({ job: "split", note_id: done.note }, seal);
      if (wrong !== undefined) say(explainWork(wrong), [], true);
    }
    change("");
    close();
    if (look) route.go(`#/notes/${done.note}`);
  }

  function choose(choice: Choice) {
    if (!menu) return;
    const [before, after] = [text.slice(0, menu.from), text.slice(cursor)];
    if (menu.sign === "@") {
      const next = `${before}${choice.text} ${after}`;
      const at = next.length - after.length;
      type(next, at);
      requestAnimationFrame(() => box.current?.setSelectionRange(at, at));
      return;
    }
    const rest = `${before}${after}`.trimStart();
    type(rest, Math.min(before.length, rest.length));
    if (choice.command !== "plan") {
      setForce(choice.command === "task" ? "task" : "note");
      return;
    }
    const loose = view ? dayOf(view).loose.filter(({ status }) => status !== "done") : [];
    close();
    route.go("#/");
    if (loose.length > 0) void find(loose.map(({ id }) => id));
    else say(t("Việc nào hôm nay cũng đã có giờ"));
  }

  function press(event: KeyboardEvent) {
    // While a Vietnamese input method is still composing, Enter belongs to it.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const { key, target } = event;
    const step = { ArrowDown: 1, ArrowUp: -1 }[key];
    if (menu && target === box.current) {
      const choice = menu.choices[picked];
      if (step) setPicked((picked + step + menu.choices.length) % menu.choices.length);
      else if ((key === "Enter" || key === "Tab") && choice) choose(choice);
      else return;
      event.preventDefault();
      return;
    }
    if (key !== "Enter" || target instanceof HTMLButtonElement || target instanceof HTMLSelectElement) return;
    if (note ? event.metaKey || event.ctrlKey : !event.shiftKey) {
      event.preventDefault();
      // Too quick to have seen what would be sent: then nothing is, and the note offers it.
      void (note ? saveNote(true) : saveTask());
    }
  }

  function escape() {
    if (menu) setShut(text);
    // Without the program there is nowhere to put a note. The text stays for the next time.
    else if (empty || !online) close();
    else void saveNote(false);
  }

  const shown = { ...understood, ...corrected };
  const today = view?.today ?? "";
  const days = (own: string | null | undefined) => daysToChoose(today, own);
  const guessed = understood?.guessed ?? [];
  const at = understood?.at != null && (corrected.day === undefined || corrected.day === understood.day) ? understood.at : null;
  const maybe = (own: boolean) => (own ? ` ${t("(tôi đoán)")}` : "");

  return (
    <Dialog label={t("Ghi nhanh")} className="cap" close={close} escape={escape} top>
      <div onKeyDown={press}>
        <textarea
          ref={box}
          autoFocus
          rows={1}
          aria-label={t("Bạn đang vướng gì?")}
          placeholder={ready ? t("Bạn đang vướng gì?") : ""}
          aria-autocomplete="list"
          aria-controls={menu ? "capture-menu" : undefined}
          aria-activedescendant={menu ? `capture-${picked}` : undefined}
          value={text}
          onChange={(event) => type(event.target.value, event.target.selectionStart)}
          onSelect={(event) => setCursor(event.currentTarget.selectionStart)}
        />
        {menu && (
          <ul id="capture-menu" role="listbox" aria-label={menu.sign === "/" ? t("Lệnh") : t("Người và việc")} className="menu">
            {menu.choices.map((choice, index) => (
              <li
                key={choice.text}
                id={`capture-${index}`}
                role="option"
                aria-selected={index === picked}
                onPointerDown={(event) => {
                  event.preventDefault();
                  choose(choice);
                }}
              >
                {choice.text}
              </li>
            ))}
          </ul>
        )}
        {!menu && empty && (
          <p className="tips">
            {t("Ví dụ: “mai 9h gọi anh Nam về báo giá, 30 phút”. Gõ @ để chọn người hoặc việc, / để chọn lệnh.")}
          </p>
        )}
        {!empty && note && (
          <div className="got">
            <div className="bar">
              <span className="small">
                {split && cost.shown
                  ? t(
                      "Gửi đúng {0} chữ ở trên tới Claude, khoảng {1} token.",
                      text.trim().split(/\s+/).length,
                      number(cost.shown.tokens),
                    )
                  : t("Giữ nguyên lời bạn gõ, rồi bạn chọn câu nào là việc.")}
              </span>
              <button type="button" className="quiet" disabled={!online || busy} onClick={() => void saveNote(false)}>
                {t("Chỉ cất")}
              </button>
              <button type="button" className="btn go" disabled={!online || busy || (split && !cost.ready)} onClick={() => void saveNote(true)}>
                {split ? t("Tách thành việc") : t("Chọn việc")} <kbd aria-hidden="true">{SHORTCUT} Enter</kbd>
              </button>
            </div>
          </div>
        )}
        {!empty && !note && (
          <div className="got">
            <input
              className="ti"
              aria-label={t("Tên việc")}
              maxLength={300}
              value={shown.title ?? text.trim()}
              onChange={(event) => correct({ title: event.target.value })}
            />
            <div className="chips">
              <select
                aria-label={t("Ngày làm")}
                className={shown.day ? "" : "none"}
                value={shown.day ?? ""}
                onChange={(event) => correct({ day: event.target.value || null })}
              >
                <option value="">{t("Ngày làm")}</option>
                {days(shown.day).map((day) => (
                  <option key={day} value={day}>
                    {t("Làm {0}", onDay(day, today))}
                    {at !== null && day === understood?.day && `, ${clock(at)}`}
                    {maybe(day === understood?.day && corrected.day === undefined && guessed.length > 0)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Hạn")}
                className={shown.due ? "" : "none"}
                value={shown.due ?? ""}
                onChange={(event) => correct({ due: event.target.value || null })}
              >
                <option value="">{t("Hạn")}</option>
                {days(shown.due).map((day) => (
                  <option key={day} value={day}>
                    {t("Hạn hết {0}", onDay(day, today))}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Thời lượng")}
                className={shown.minutes ? "" : "none"}
                value={shown.minutes ?? ""}
                onChange={(event) => correct({ minutes: event.target.value ? Number(event.target.value) : null })}
              >
                <option value="">{t("{0}, tạm tính", length(USUAL_MINUTES))}</option>
                {lengths(shown.minutes ?? null).map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {length(minutes)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Mức gấp")}
                className={shown.urgent ? "hot" : "none"}
                value={shown.urgent ? "1" : ""}
                onChange={(event) => correct({ urgent: event.target.value === "1" })}
              >
                <option value="">{t("Không gấp")}</option>
                <option value="1">{t("Gấp")}</option>
              </select>
              <input
                aria-label={t("Người liên quan")}
                placeholder={t("Người")}
                className={shown.person ? "" : "none"}
                size={9}
                maxLength={200}
                value={shown.person ?? ""}
                onChange={(event) => correct({ person: event.target.value })}
              />
              {view && view.spaces.length > 1 && (
                <select
                  aria-label={t("Không gian")}
                  value={space ?? view.spaces[0]?.id}
                  onChange={(event) => setSpace(Number(event.target.value))}
                >
                  {view.spaces.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="bar">
              <span className="small">
                {online ? t("Esc để cất nguyên lời vào Ghi chú") : t("Đang mất kết nối. Lời bạn gõ vẫn được giữ ở đây.")}
              </span>
              <button type="button" className="btn go" disabled={!online || busy} onClick={() => void saveTask()}>
                {t("Tạo việc")} <kbd aria-hidden="true">Enter</kbd>
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
