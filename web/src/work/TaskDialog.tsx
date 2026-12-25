import { type FormEvent, type ReactNode, useEffect, useState } from "react";

import { type Status, type Task, type TaskChange, work } from "../api/work";
import { daysToChoose } from "../calendar/selects";
import { t } from "../language";
import { Attached, Solutions, SolutionsPart } from "../claude/Solutions";
import { BriefForm } from "./BriefForm";
import { Dialog } from "./Dialog";
import { taskOf, useWork } from "./state";
import { useFindTime } from "./TaskRow";
import { Check } from "./TaskRow";
import { explainWork, STATUSES, USUAL_MINUTES } from "./text";
import { addDays, clock, dayTitle, length, lengths } from "./time";

const ALL = Object.keys(STATUSES) as Status[];

/** Everything about one task. */
export function TaskDialog({ id, ways, close }: { id: number; ways?: boolean; close: () => void }) {
  const { view } = useWork();
  const here = taskOf(view, id);
  // Old ones are not in the view, for example when they were found by searching.
  const [older, setOlder] = useState<Task>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    if (here) return;
    void work.task(id).then((result) => {
      setProblem(result.problem);
      if (result.data) setOlder(result.data);
    });
  }, [id, here, view]);
  const task = here ?? older;
  const [solving, setSolving] = useState(ways ?? false);
  if (task && solving) {
    return (
      <Dialog key="ways" label={t("Hướng giải quyết: {0}", task.title)} className="wide" close={close}>
        <Solutions task={task} back={() => setSolving(false)} />
      </Dialog>
    );
  }
  return (
    <Dialog label={task?.title ?? t("Việc")} className="wide" close={close}>
      {task ? <Details key={task.id} task={task} close={close} solve={() => setSolving(true)} /> : <p>{problem ? explainWork(problem) : t("Đang tải…")}</p>}
    </Dialog>
  );
}

function Details({ task, close, solve }: { task: Task; close: () => void; solve: () => void }) {
  const { view, act, online } = useWork();
  const today = view?.today ?? "";
  const [asking, setAsking] = useState(false);
  const setStatus = (status: Status) =>
    void act(work.setStatus(task.id, status), () => ({ text: t("Đã chuyển sang “{0}”", t(STATUSES[status])) }));

  return (
    <>
      <h2 className="wrap-anywhere">{task.title}</h2>
      {task.status === "waiting" && task.ask_on && (
        <p>{t("Đang chờ {0}. Hỏi lại {1}.", task.waiting_for, dayTitle(task.ask_on, today).toLowerCase())}</p>
      )}
      <div role="group" aria-label={t("Trạng thái")} className="mt-2 flex flex-wrap gap-1">
        {ALL.map((status) => (
          <button
            key={status}
            type="button"
            className="quiet pick1"
            aria-pressed={task.status === status}
            disabled={!online}
            onClick={() => (status === "waiting" ? setAsking(true) : (setAsking(false), setStatus(status)))}
          >
            {t(STATUSES[status])}
          </button>
        ))}
      </div>
      {asking && <Waiting task={task} today={today} done={() => setAsking(false)} />}
      <Fields task={task} today={today} close={close} />
      <Part name={t("Giờ làm")}>
        <Times task={task} />
      </Part>
      {task.parent_id === null && (
        <Part name={t("Việc con")}>
          <Subtasks task={task} />
        </Part>
      )}
      {task.links.length > 0 && (
        <Part name={t("Trang đã gắn")}>
          <Attached task={task} />
        </Part>
      )}
      {task.status !== "done" && task.status !== "dropped" && (
        <Part name={t("Hướng giải quyết")}>
          <SolutionsPart task={task} open={solve} />
        </Part>
      )}
      <Origin task={task} close={close} />
      <details className="mt-6 border-t border-rule pt-4">
        <summary className="cursor-pointer font-semibold">{t("Giao cho Claude Code")}</summary>
        <BriefForm task={task} />
      </details>
      <div className="bar !mt-6">
        <button type="button" className="quiet" onClick={close}>
          {t("Đóng")}
        </button>
      </div>
    </>
  );
}

const Part = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="mt-6 border-t border-rule pt-4">
    <h3 className="font-semibold">{name}</h3>
    {children}
  </section>
);

function Waiting({ task, today, done }: { task: Task; today: string; done: () => void }) {
  const { act, online } = useWork();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const request = work.setStatus(task.id, "waiting", String(form.get("who")), String(form.get("ask")));
    if (await act(request, () => ({ text: t("Đã ghi. Pertune nhắc bạn hỏi lại đúng ngày.") }))) done();
  }
  return (
    <form className="form !mt-3 rounded-xl bg-soft p-4" onSubmit={(event) => void save(event)}>
      <label>
        {t("Chờ ai")}
        <input className="field" name="who" autoFocus required maxLength={200} defaultValue={task.waiting_for || task.person} />
      </label>
      <label>
        {t("Hỏi lại vào")}
        <select className="field" name="ask" defaultValue={task.ask_on ?? addDays(today, 2)}>
          {daysToChoose(today, task.ask_on).map((day) => (
            <option key={day} value={day}>
              {dayTitle(day, today)}
            </option>
          ))}
        </select>
      </label>
      <div className="bar full">
        <button className="btn" disabled={!online}>
          {t("Lưu")}
        </button>
        <button type="button" className="quiet" onClick={done}>
          {t("Thôi")}
        </button>
      </div>
    </form>
  );
}

function Fields({ task, today, close }: { task: Task; today: string; close: () => void }) {
  const { view, act, online } = useWork();
  const [change, setChange] = useState<TaskChange>({});
  const now = { ...task, ...change };
  const set = (more: TaskChange) => setChange({ ...change, ...more });
  const changed = Object.keys(change).length > 0;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (await act(work.change(task.id, change), () => ({ text: t("Đã lưu") }))) close();
  }

  const day = (name: "day" | "due", label: string) => (
    <label>
      {label}
      <select className="field" value={now[name] ?? ""} onChange={(event) => set({ [name]: event.target.value || null })}>
        <option value="">{t("Không có")}</option>
        {daysToChoose(today, now[name]).map((one) => (
          <option key={one} value={one}>
            {dayTitle(one, today)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form className="form" onSubmit={(event) => void save(event)}>
      <label className="full">
        {t("Tên việc")}
        <input
          className="field"
          required
          maxLength={300}
          value={now.title}
          onChange={(event) => set({ title: event.target.value })}
        />
      </label>
      {day("day", t("Ngày làm"))}
      {day("due", t("Hạn, hết ngày"))}
      <label>
        {t("Thời lượng")}
        <select
          className="field"
          value={now.minutes ?? ""}
          onChange={(event) => set({ minutes: event.target.value ? Number(event.target.value) : null })}
        >
          <option value="">{t("{0}, tạm tính", length(USUAL_MINUTES))}</option>
          {lengths(now.minutes).map((minutes) => (
            <option key={minutes} value={minutes}>
              {length(minutes)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Mức gấp")}
        <select
          className="field"
          value={now.urgent ? "1" : ""}
          onChange={(event) => set({ urgent: event.target.value === "1" })}
        >
          <option value="">{t("Không gấp")}</option>
          <option value="1">{t("Gấp")}</option>
        </select>
      </label>
      <label>
        {t("Người liên quan")}
        <input className="field" maxLength={200} value={now.person} onChange={(event) => set({ person: event.target.value })} />
      </label>
      <label>
        {t("Dự án")}
        <input className="field" maxLength={200} value={now.project} onChange={(event) => set({ project: event.target.value })} />
      </label>
      {view && view.spaces.length > 1 && (
        <label>
          {t("Không gian")}
          <select className="field" value={now.space_id} onChange={(event) => set({ space_id: Number(event.target.value) })}>
            {view.spaces.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="bar full">
        <button className="btn go" disabled={!online || !changed}>
          {t("Lưu")}
        </button>
      </div>
    </form>
  );
}

function Times({ task }: { task: Task }) {
  const { view, setOpen, online } = useWork();
  const find = useFindTime();
  if (!view) return null;
  const blocks = view.blocks
    .filter((block) => block.task_id === task.id)
    .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
  return (
    <>
      <ul className="mt-1">
        {blocks.map((block) => (
          <li key={block.id} className="flex items-center gap-3">
            <button type="button" className="linkish min-h-9" onClick={() => setOpen({ kind: "block", id: block.id })}>
              {dayTitle(block.day, view.today)}, {clock(block.start)}
            </button>
            <span className="small soft">
              {length(block.minutes)}
              {!block.accepted && `, ${t("mới đề xuất")}`}
            </span>
          </li>
        ))}
      </ul>
      {!blocks.some((block) => block.day >= view.today) && task.status !== "done" && task.status !== "dropped" && (
        <div className="bar !mt-2 !gap-1.5">
          <button type="button" className="btn s" disabled={!online} onClick={() => void find([task.id])}>
            {t("Tìm giờ trống")}
          </button>
          <button type="button" className="quiet" onClick={() => setOpen({ kind: "place", task: task.id })}>
            {t("Tự chọn giờ")}
          </button>
        </div>
      )}
    </>
  );
}

function Subtasks({ task }: { task: Task }) {
  const { act, online } = useWork();
  const [title, setTitle] = useState("");
  async function add(event: FormEvent) {
    event.preventDefault();
    if (title.trim() && (await act(work.add({ title, parent_id: task.id }), () => undefined))) setTitle("");
  }
  return (
    <>
      <ul className="subs">
        {task.subtasks.map((one) => (
          <li key={one.id} className={one.status === "done" ? "isdone" : ""}>
            <Check task={one} />
            <span className="wrap-anywhere">
              {one.title}
              {one.link_title && (
                <small className="soft block">
                  {t("Claude viết từ")}{" "}
                  {one.link ? (
                    <a className="linkish" href={one.link} target="_blank" rel="noreferrer">
                      {one.link_title}
                    </a>
                  ) : (
                    one.link_title
                  )}
                </small>
              )}
            </span>
            <span className="small soft">{one.minutes ? length(one.minutes) : ""}</span>
            <button
              type="button"
              className="quiet"
              aria-label={t("Bỏ “{0}”", one.title)}
              disabled={!online}
              onClick={() => void act(work.setStatus(one.id, "dropped"), () => ({ text: t("Đã bỏ việc con") }))}
            >
              {t("Bỏ")}
            </button>
          </li>
        ))}
      </ul>
      <form className="mt-2 flex gap-2" onSubmit={(event) => void add(event)}>
        <input
          className="field min-w-0"
          aria-label={t("Việc con mới")}
          placeholder={t("Một bước nhỏ, làm xong trong một lần")}
          maxLength={300}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button className="btn" disabled={!online || !title.trim()}>
          {t("Thêm")}
        </button>
      </form>
    </>
  );
}

/** Where it came from: the user's own words, or a page. */
function Origin({ task, close }: { task: Task; close: () => void }) {
  const raw = task.raw.trim();
  if (!task.link && !task.note_id && (!raw || raw === task.title)) return null;
  return (
    <Part name={t("Từ đâu ra")}>
      {raw && <p className="mt-1 [font-family:var(--font-raw)] text-lg wrap-anywhere whitespace-pre-wrap">{raw}</p>}
      {task.note_id !== null && (
        <a className="linkish" href={`#/notes/${task.note_id}/${task.note_start ?? 0}`} onClick={close}>
          {t("Xem câu gốc trong ghi chú")}
        </a>
      )}
      {task.link && (
        <a className="linkish wrap-anywhere" href={task.link} target="_blank" rel="noreferrer">
          {task.link_title || t("Mở bài gốc")}
        </a>
      )}
    </Part>
  );
}
