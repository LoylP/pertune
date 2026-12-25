import { type FormEvent, type ReactNode, useState } from "react";

import { assist, type Item, type NoteHelp, type Run } from "../api/assist";
import { type Corrected, type Note, work } from "../api/work";
import { daysToChoose } from "../calendar/selects";
import { t, type Words } from "../language";
import { useWork } from "../work/state";
import { explainWork, USUAL_MINUTES } from "../work/text";
import { clock, dayTitle, length, lengths, onDay } from "../work/time";
import { CostLine, Exactly, NotReady, Running, Steps, useSend } from "./parts";
import { useAssist } from "./state";
import { seconds, tokens } from "./text";

const LABELS: Record<Exclude<Item["group"], "todo">, Words> = {
  problem: "Vấn đề",
  decided: "Đã chốt",
  question: "Còn hỏi",
  watch: "Để ý",
};
const WORDS = /\s+/;

/** What a sentence does while the user points at it. */
export type Point = (start: number) => { onMouseEnter: () => void; onFocus: () => void; onMouseLeave: () => void };

type Props = {
  note: Note;
  help: NoteHelp;
  reload: () => void;
  /** The words between two places of the note. */
  part: (from: number, to?: number) => string;
  point: Point;
  /** A task that exists already. */
  made: (task: number, start: number) => ReactNode;
};

/** The note at the left, and at the right what Claude makes of it. The user takes it part by part. */
export function NoteSide({ note, help, reload, part, point, made }: Props) {
  const { act, online } = useWork();
  const { claude, usable } = useAssist();
  // The user goes on by hand after Claude stopped half way.
  const [byHand, setByHand] = useState(false);
  const { run, items } = help;
  const going = run?.state === "running";
  const open = items.filter((item) => item.state === "new");
  const todo = open.filter((item) => item.group === "todo");
  const others = items.filter((item) => item.group !== "todo" && item.state !== "dropped");
  const dropped = items.filter((item) => item.state === "dropped").length;
  const sentences = note.sentences.map((sentence) => ({ ...sentence, text: part(sentence.start, sentence.end) }));
  const starts = sentences.map(({ start }) => start);

  // Without anything from Claude, every sentence waits for the user.
  const untouched = items.length === 0 && run?.state !== "done";
  const left = sentences.filter(
    ({ start, task }) =>
      task === null &&
      !going &&
      (untouched || help.unsorted.includes(start) || (byHand && starts.indexOf(start) >= help.first)),
  );
  // In the order of the note.
  const rows = [
    ...todo.map((item) => ({ start: item.start, key: `item${item.id}`, row: <Todo item={item} point={point} /> })),
    ...items
      .filter((item) => item.group === "todo" && item.state === "taken" && item.task !== null)
      .map((item) => ({ start: item.start, key: `task${item.task}`, row: made(item.task ?? 0, item.start) })),
    ...sentences
      .filter(({ task }) => task !== null && !items.some((item) => item.task === task))
      .map(({ start, task }) => ({ start, key: `task${task}`, row: made(task ?? 0, start) })),
  ].sort((a, b) => a.start - b.start);

  const takeAll = () =>
    void act(assist.take(todo.map(({ id }) => id)), () => ({ text: t("Đã tạo {0} việc", todo.length) }));

  return (
    <>
      {run && going && <Running run={run} claude={progress(help, starts)} next={["read", "claude", "fit"]} />}
      {run?.state === "done" && (
        <details className="run done-run">
          <summary>
            {t("Xong trong {0}, {1}", seconds(run.seconds), tokens(run))}
          </summary>
          <Steps run={run} claude={progress(help, starts)} />
          {run.refused > 0 && <p className="small soft">{t("Bỏ {0} dòng Claude trả lời không đúng quy tắc.", run.refused)}</p>}
          {usable && <SendAgain note={note.id} help={help} sent={reload} />}
        </details>
      )}
      {run && !going && run.state !== "done" && !byHand && (
        <Halted run={run} help={help} starts={starts}>
          {usable ? (
            <SendAgain note={note.id} help={help} sent={reload} byHand={() => setByHand(true)} />
          ) : (
            <NotReady>
              <button type="button" className="quiet -ml-2.5" onClick={() => setByHand(true)}>
                {t("Tự tách bằng tay")}
              </button>
            </NotReady>
          )}
        </Halted>
      )}
      {!run && sentences.some(({ task }) => task === null) && usable && <First note={note} sent={reload} />}
      {!run && claude?.on && claude.ai_on && !usable && (
        <div className="run">
          <NotReady />
        </div>
      )}

      {(rows.length > 0 || todo.length > 0) && !untouched && (
        <div className="gh">
          <h2>{t("Việc đề xuất")}</h2>
          {todo.length > 1 && !going && (
            <button type="button" className="btn go s" disabled={!online} onClick={takeAll}>
              {t("Nhận cả {0} việc", todo.length)}
            </button>
          )}
        </div>
      )}
      {untouched && !going && (
        <div className="gh">
          <h2>{t("Câu nào là việc?")}</h2>
        </div>
      )}
      <ul>
        {untouched
          ? sentences.map((sentence) =>
              sentence.task !== null ? (
                <Keyed key={sentence.start}>{made(sentence.task, sentence.start)}</Keyed>
              ) : (
                !going && <ByHand key={sentence.start} note={note.id} {...sentence} point={point} />
              ),
            )
          : rows.map(({ key, row }) => <Keyed key={key}>{row}</Keyed>)}
      </ul>
      {others.length > 0 && (
        <>
          <div className="gh">
            <h2>{t("Ghi nhận thêm")}</h2>
          </div>
          <ul>
            {others.map((item) => (
              <Noted key={item.id} item={item} point={point} />
            ))}
          </ul>
        </>
      )}
      {!untouched && left.length > 0 && (
        <>
          <div className="gh">
            <h2>{t("Chưa phân loại")}</h2>
          </div>
          <ul>
            {left.map((sentence) => (
              <ByHand key={sentence.start} note={note.id} {...sentence} point={point} />
            ))}
          </ul>
        </>
      )}
      {dropped > 0 && <p className="small soft mt-3.5">{t("Đã bỏ {0} đề xuất.", dropped)}</p>}
    </>
  );
}

const Keyed = ({ children }: { children: ReactNode }) => children;

/** Claude answers in the order of the note, so the last sentence it wrote about tells how far it is. */
function progress({ items, run, first, count }: NoteHelp, starts: number[]): string {
  if (run?.state === "done") return t("Claude tách và viết gọn {0} câu", count);
  const written = run?.state === "running" ? items.map(({ start }) => starts.indexOf(start) + 1) : [first];
  return t("Claude tách và viết gọn, câu {0} trên {1}", Math.min(Math.max(first, ...written) + 1, count), count);
}

function First({ note, sent }: { note: Note; sent: () => void }) {
  const { online } = useWork();
  const cost = useSend({ job: "split", note_id: note.id }, sent);
  return (
    <div className="run">
      <h2>{t("Để Claude tách giúp?")}</h2>
      <p className="small soft mt-1">
        {t("Gửi đúng {0} chữ của ghi chú này tới Claude. Bạn xem lại rồi mới nhận.", note.text.trim().split(WORDS).length)}
      </p>
      <Exactly preview={cost.shown} />
      <div className="bar !mt-2">
        <button type="button" className="btn go" disabled={!online || !cost.ready} onClick={cost.go}>
          {t("Tách thành việc")}
        </button>
      </div>
      <div className="mt-2">
        <CostLine {...cost} />
      </div>
    </div>
  );
}

function Halted({ run, help, starts, children }: { run: Run; help: NoteHelp; starts: number[]; children: ReactNode }) {
  return (
    <div className="run">
      <Steps run={run} claude={progress(help, starts)} next={["fit"]} />
      <p className="mt-2.5">
        {run.state === "stopped" ? (
          <b>{t("Đã dừng.")}</b>
        ) : (
          <b className="bad" role="alert">
            {run.state === "interrupted" ? t("Pertune đã tắt giữa chừng.") : explainWork(run.problem ?? "")}
          </b>
        )}{" "}
        {help.first > 0 ? t("Giữ {0} câu đã xong.", help.first) : t("Ghi chú còn nguyên.")}{" "}
        {run.tokens !== null && t("Lần này tính {0}.", tokens(run))}
      </p>
      {children}
    </div>
  );
}

/** Goes on from the first sentence that is not done, or does all of it again for another wish. */
function SendAgain({ note, help, sent, byHand }: { note: number; help: NoteHelp; sent: () => void; byHand?: () => void }) {
  const { online } = useWork();
  const [ask, setAsk] = useState(help.ask);
  const cost = useSend({ job: "split", note_id: note, ask }, sent);
  const first = cost.shown?.first ?? 0;
  const halted = byHand !== undefined;
  const failed = help.run?.state === "failed" || help.run?.state === "interrupted";
  return (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        cost.go();
      }}
    >
      <label className="small soft">
        {t("Yêu cầu cho Claude")}
        <textarea
          className="field mt-1 block text-base text-ink"
          rows={2}
          maxLength={2000}
          placeholder={t("Ví dụ: gộp các việc in ấn thành một")}
          value={ask}
          onChange={(event) => setAsk(event.target.value)}
        />
      </label>
      <p className="small soft mt-2">
        {first > 0
          ? t("Gửi tiếp từ câu {0} trên {1} tới Claude, một lần gọi nữa.", first + 1, help.count)
          : t("Gửi lại cả ghi chú tới Claude, một lần gọi nữa. Việc đã nhận vẫn giữ.")}
      </p>
      <CostLine {...cost} />
      <Exactly preview={cost.shown} />
      <div className="bar !mt-2">
        <button className="btn go" disabled={!online || !cost.ready}>
          {!halted ? t("Tách lại") : first === 0 ? t("Thử lại") : failed ? t("Thử lại từ câu {0}", first + 1) : t("Chạy tiếp")}
        </button>
        {byHand && (
          <button type="button" className="quiet" onClick={byHand}>
            {help.items.length > 0 ? t("Dùng phần đã có") : t("Tự tách bằng tay")}
          </button>
        )}
      </div>
    </form>
  );
}

function Todo({ item, point }: { item: Item; point: Point }) {
  const { view, act, online } = useWork();
  const [editing, setEditing] = useState(false);
  const today = view?.today ?? "";

  const take = (corrected?: Corrected) =>
    void act(assist.take([item.id], corrected), (done, now) => {
      const block = now?.blocks.find(({ id }) => id === done.blocks[0]);
      return {
        text: block && now ? t("Đã tạo việc. Đề xuất {0} lúc {1}", onDay(block.day, now.today), clock(block.start)) : t("Đã tạo việc"),
      };
    });

  if (editing) return <Edit item={item} today={today} close={() => setEditing(false)} take={take} />;
  return (
    <li className="card" {...point(item.start)}>
      <div className="in">
        <span className="t wrap-anywhere">{item.text}</span>
        <span className="meta">
          {item.urgent && <span className="tag">{t("Gấp")}</span>}
          {item.day && <span>{t("Làm {0}", onDay(item.day, today))}</span>}
          {item.due && <span>{t("Hạn hết {0}", onDay(item.due, today))}</span>}
          <span>{item.minutes ? length(item.minutes) : t("{0}, tạm tính", length(USUAL_MINUTES))}</span>
          {item.slot && <span>{t("Trống lúc {0} {1}", clock(item.slot.start), onDay(item.slot.day, today))}</span>}
        </span>
        <span className="acts">
          <button
            type="button"
            className="quiet"
            aria-label={t("Bỏ “{0}”", item.text)}
            disabled={!online}
            onClick={() => void act(assist.drop(item.id), () => ({ text: t("Đã bỏ") }))}
          >
            {t("Bỏ")}
          </button>
          <button type="button" className="quiet" aria-label={t("Sửa “{0}”", item.text)} onClick={() => setEditing(true)}>
            {t("Sửa")}
          </button>
          <button
            type="button"
            className="btn s"
            aria-label={t("Nhận “{0}”", item.text)}
            disabled={!online}
            onClick={() => take()}
          >
            {t("Nhận")}
          </button>
        </span>
      </div>
    </li>
  );
}

type EditProps = { item: Item; today: string; close: () => void; take: (corrected: Corrected) => void };

function Edit({ item, today, close, take }: EditProps) {
  const { online } = useWork();
  const [change, setChange] = useState<Corrected>({});
  const now = { title: item.text, due: item.due, minutes: item.minutes, ...change };
  const set = (more: Corrected) => setChange({ ...change, ...more });
  function save(event: FormEvent) {
    event.preventDefault();
    take(change);
  }
  return (
    <li className="card">
      <form className="form" onSubmit={save}>
        <label className="full">
          {t("Tên việc")}
          <input
            className="field"
            autoFocus
            required
            maxLength={300}
            value={now.title}
            onChange={(event) => set({ title: event.target.value })}
          />
        </label>
        <label>
          {t("Hạn, hết ngày")}
          <select className="field" value={now.due ?? ""} onChange={(event) => set({ due: event.target.value || null })}>
            <option value="">{t("Không có")}</option>
            {daysToChoose(today, now.due).map((day) => (
              <option key={day} value={day}>
                {dayTitle(day, today)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Thời lượng")}
          <select
            className="field"
            value={now.minutes ?? ""}
            onChange={(event) => set({ minutes: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">{t("{0}, tạm tính", length(USUAL_MINUTES))}</option>
            {lengths(now.minutes ?? null).map((minutes) => (
              <option key={minutes} value={minutes}>
                {length(minutes)}
              </option>
            ))}
          </select>
        </label>
        <div className="bar full !mt-0">
          <button className="btn s" disabled={!online}>
            {t("Nhận")}
          </button>
          <button type="button" className="quiet" onClick={close}>
            {t("Thôi")}
          </button>
        </div>
      </form>
    </li>
  );
}

/** Not a task: what was decided, what is wrong, what is still open. */
function Noted({ item, point }: { item: Item; point: Point }) {
  const { act, online } = useWork();
  if (item.group === "todo") return null;
  return (
    <li className={`li ${item.state === "taken" ? "ok" : ""}`} {...point(item.start)}>
      <span className="lab">{t(LABELS[item.group])}</span>
      <span className="t wrap-anywhere">{item.text}</span>
      {item.state === "new" ? (
        <span className="acts">
          <button
            type="button"
            className="quiet"
            aria-label={t("Bỏ “{0}”", item.text)}
            disabled={!online}
            onClick={() => void act(assist.drop(item.id), () => ({ text: t("Đã bỏ") }))}
          >
            {t("Bỏ")}
          </button>
          <button
            type="button"
            className="quiet"
            aria-label={t("Giữ “{0}”", item.text)}
            disabled={!online}
            onClick={() => void act(assist.take([item.id]), () => ({ text: t("Đã giữ") }))}
          >
            {t("Giữ")}
          </button>
        </span>
      ) : (
        <span className="small soft">{t("Đã giữ")}</span>
      )}
    </li>
  );
}

/** A sentence the user turns into a task without any AI. */
function ByHand({ note, start, text, point }: { note: number; start: number; text: string; point: Point }) {
  const { act, online } = useWork();
  return (
    <li className="card" {...point(start)}>
      <div className="in">
        <span className="wrap-anywhere">{text}</span>
        <button
          type="button"
          className="btn s"
          aria-label={t("Thành việc: {0}", text)}
          disabled={!online}
          onClick={() => void act(work.fromSentence(note, start), () => ({ text: t("Đã tạo việc") }))}
        >
          {t("Thành việc")}
        </button>
      </div>
    </li>
  );
}
