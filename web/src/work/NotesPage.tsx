import { useEffect, useRef, useState } from "react";

import { type Note, work } from "../api/work";
import { Gear } from "../Frame";
import { Icon } from "../icons";
import { t } from "../language";
import { route } from "../route";
import { proposals, taskOf, useWork } from "./state";
import { explainWork, minutesOf } from "./text";
import { clock, length, moment, onDay } from "./time";

type Listed = NonNullable<Awaited<ReturnType<typeof work.notes>>["data"]>;

/** "#/notes/3/120" is note 3, with the sentence that starts at letter 120 in sight. */
export function NotesPage({ address }: { address: string }) {
  const { view, setCapture } = useWork();
  const [list, setList] = useState<Listed>();
  const [problem, setProblem] = useState<string>();
  const [, , id = "", start] = address.split("/");
  const today = view?.today ?? "";

  // After every change of anything, so that undoing brings a note back.
  useEffect(() => {
    void work.notes().then((result) => {
      setProblem(result.problem);
      if (result.data) setList(result.data);
    });
  }, [view]);

  return (
    <div className={`notes ${id ? "in" : ""}`}>
      <section className="nl" aria-label={t("Các ghi chú")}>
        <h1>{t("Ghi chú")}</h1>
        {!id && <Gear />}
        <div className="px-3 pb-3">
          <button type="button" className="btn s" onClick={() => setCapture({ on: true, note: true })}>
            <Icon name="plus" size={16} />
            {t("Ghi chú mới")}
          </button>
        </div>
        {problem && <p className="bad px-3">{explainWork(problem)}</p>}
        {list?.length === 0 && (
          <p className="soft px-3">{t("Chưa có ghi chú. Gõ hoặc dán nội dung cuộc họp, rồi chọn câu nào là việc.")}</p>
        )}
        {list?.map((note) => (
          <button
            key={note.id}
            type="button"
            className="note"
            aria-current={String(note.id) === id ? "true" : undefined}
            onClick={() => route.go(`#/notes/${note.id}`)}
          >
            <span className="l">{note.start}</span>
            <span className="d">
              {moment(note.at, today)}
              {note.tasks > 0 && `, ${t("{0} việc", note.tasks)}`}
            </span>
          </button>
        ))}
      </section>
      {id ? (
        <OneNote key={id} id={Number(id)} start={start === undefined ? undefined : Number(start)} />
      ) : (
        <>
          <section className="doc">{list && list.length > 0 && <p className="soft">{t("Chọn một ghi chú để đọc.")}</p>}</section>
          <section className="pro" aria-hidden="true" />
        </>
      )}
    </div>
  );
}

function OneNote({ id, start }: { id: number; start: number | undefined }) {
  const { view, act, online } = useWork();
  const [note, setNote] = useState<Note>();
  const [problem, setProblem] = useState<string>();
  const [lit, setLit] = useState(start);
  const shown = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    void work.note(id).then((result) => {
      setProblem(result.problem);
      if (result.data) setNote(result.data);
    });
  }, [id, view]);
  useEffect(() => {
    if (note && start !== undefined) shown.current?.scrollIntoView?.({ block: "center" });
    // Only when the note has arrived, not on every change to it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note === undefined, start]);

  if (!note || !view) {
    return (
      <section className="doc">
        <Back />
        <p className="soft">{problem ? explainWork(problem) : t("Đang tải…")}</p>
      </section>
    );
  }

  // Counted in whole characters, as the backend does. An emoji is two in JavaScript.
  const letters = [...note.text];
  const part = (from: number, to?: number) => letters.slice(from, to).join("");
  const mine = new Set(note.sentences.map(({ task }) => task));
  const waiting = proposals(view).filter((block) => mine.has(block.task_id));
  const tasks = new Set(waiting.map((block) => block.task_id)).size;
  const last = note.sentences.at(-1)?.end ?? 0;

  async function remove() {
    const text = t("Đã xoá ghi chú. Bản sao lưu cũ vẫn giữ nó, xoá ở Settings, mục Dữ liệu.");
    if (await act(work.deleteNote(id), () => ({ text }))) route.replace("#/notes");
  }

  return (
    <>
      <section className="doc" aria-label={t("Lời gốc của bạn")}>
        <Back />
        <p className="small soft">{t("{0}, lời gốc của bạn", moment(note.at, view.today))}</p>
        <p className="raw wrap-anywhere">
          {note.sentences.map((sentence, index) => (
            <span key={sentence.start}>
              {part(index === 0 ? 0 : (note.sentences[index - 1]?.end ?? 0), sentence.start)}
              <span ref={sentence.start === start ? shown : undefined} className={sentence.start === lit ? "hit" : ""}>
                {part(sentence.start, sentence.end)}
              </span>
            </span>
          ))}
          {part(last)}
        </p>
        <button type="button" className="quiet mt-6 -ml-2.5" disabled={!online} onClick={() => void remove()}>
          {t("Xoá ghi chú")}
        </button>
      </section>
      <section className="pro" aria-label={t("Chọn câu nào là việc")}>
        <div className="gh">
          <h2>{t("Câu nào là việc?")}</h2>
        </div>
        <ul>
          {note.sentences.map((sentence) => {
            const { start: at } = sentence;
            const point = { onMouseEnter: () => setLit(at), onFocus: () => setLit(at), onMouseLeave: () => setLit(undefined) };
            if (sentence.task !== null) return <Made key={at} task={sentence.task} point={point} />;
            return (
              <li key={at} className="card" {...point}>
                <div className="in">
                  <span className="wrap-anywhere">{part(at, sentence.end)}</span>
                  <button
                    type="button"
                    className="btn s"
                    aria-label={t("Thành việc: {0}", part(at, sentence.end))}
                    disabled={!online}
                    onClick={() => void act(work.fromSentence(id, at), () => ({ text: t("Đã tạo việc") }))}
                  >
                    {t("Thành việc")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {tasks > 0 && (
          <div className="foot bar">
            <p>{t("Có giờ cho {0} việc", tasks)}</p>
            <a href="#/week" className="quiet">
              {t("Xem trên lịch")}
            </a>
            <button
              type="button"
              className="btn"
              disabled={!online}
              onClick={() => void act(work.accept(waiting.map((block) => block.id)), () => ({ text: t("Đã nhận {0} giờ", tasks) }))}
            >
              {t("Nhận giờ")}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

const Back = () => (
  <a href="#/notes" className="quiet only-s mb-2.5 -ml-2.5 items-center gap-1">
    <Icon name="back" size={18} />
    {t("Mọi ghi chú")}
  </a>
);

type Point = { onMouseEnter: () => void; onFocus: () => void; onMouseLeave: () => void };

/** A sentence that is a task already. */
function Made({ task: id, point }: { task: number; point: Point }) {
  const { view, setOpen } = useWork();
  const task = taskOf(view, id);
  const block = view?.blocks.find((one) => one.task_id === id);
  return (
    <li className="card ok" {...point}>
      <div className="in">
        <span className="tick pt-0.5">
          <Icon name="tick" size={18} />
        </span>
        <button type="button" className="t wrap-anywhere" onClick={() => setOpen({ kind: "task", id })}>
          {task?.title ?? t("Xem việc này")}
        </button>
        {task && view && (
          <span className="meta">
            {task.urgent && <span className="tag">{t("Gấp")}</span>}
            {task.due && <span>{t("Hạn hết {0}", onDay(task.due, view.today))}</span>}
            <span>{length(minutesOf(task))}</span>
            {block && (
              <span>
                {!block.accepted && `${t("Đề xuất:")} `}
                {clock(block.start)} {onDay(block.day, view.today)}
              </span>
            )}
          </span>
        )}
      </div>
    </li>
  );
}
