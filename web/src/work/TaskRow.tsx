import { type Block, type Task, type Work, work } from "../api/work";
import { Tip } from "../claude/NewsHelp";
import { Icon } from "../icons";
import { t } from "../language";
import { nextBlock, useWork } from "./state";
import { minutesOf } from "./text";
import { clock, dayTitle, length, onDay, shortWeekday, weekday } from "./time";

/** One press, one task done. Pressing again takes it back. */
export function Check({ task }: { task: Task }) {
  const { act, online } = useWork();
  const done = task.status === "done";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={t("Xong: {0}", task.title)}
      className="check"
      disabled={!online}
      onClick={() =>
        void act(work.setStatus(task.id, done ? "todo" : "done"), () => ({ text: done ? t("Đã mở lại") : t("Đã xong") }))
      }
    >
      <i>
        <Icon name="tick" size={14} />
      </i>
    </button>
  );
}

/** Finds a time by the rules and offers it at once. */
export function useFindTime() {
  const { act, setOpen } = useWork();
  return (tasks: number[]) =>
    act(work.propose(tasks), (done, view) => {
      const block = view?.blocks.find(({ id }) => id === done.blocks[0]);
      if (!block || !view) return { text: t("Không còn chỗ đủ dài trước hạn. Thử giảm thời lượng hoặc tự chọn giờ.") };
      if (tasks.length > 1) return { text: t("Đã đề xuất {0} giờ. Xem lại rồi nhận.", done.blocks.length) };
      return {
        text: t("Đề xuất {0} lúc {1}", onDay(block.day, view.today), clock(block.start)),
        actions: [
          { name: t("Nhận"), run: () => void act(work.accept(done.blocks), () => ({ text: t("Đã nhận giờ") })) },
          { name: t("Lý do"), run: () => setOpen({ kind: "block", id: block.id }) },
        ],
      };
    });
}

/** When it happens, or the way to a time. */
export function When({ task, block, dated }: { task: Task; block: Block | undefined; dated?: boolean }) {
  const { view, setOpen, online } = useWork();
  const find = useFindTime();
  const long = <small>{length(minutesOf(task))}</small>;
  if (task.status === "done" || task.status === "dropped" || task.status === "waiting" || !view) {
    return (
      <span className="time">
        <b>{block && clock(block.start)}</b>
        {long}
      </span>
    );
  }
  if (!block) {
    return (
      <button type="button" className="time un" disabled={!online} onClick={() => void find([task.id])}>
        <b>{t("Xếp giờ")}</b>
        {long}
      </button>
    );
  }
  const day = dated && block.day !== view.today ? `${shortWeekday(weekday(block.day))} ` : "";
  return (
    <button type="button" className="time" onClick={() => setOpen({ kind: "block", id: block.id })}>
      <span className="sr">
        {block.accepted ? t("Đổi giờ:") : t("Giờ đề xuất:")} {dated && dayTitle(block.day, view.today)}{" "}
      </span>
      <b>
        {day}
        {clock(block.start)}
      </b>
      {long}
    </button>
  );
}

export function Due({ due, view }: { due: string; view: Work }) {
  if (due < view.today) return <span className="tag">{t("Quá hạn {0}", onDay(due, view.today))}</span>;
  if (due === view.today) return <span className="tag">{t("Hạn hôm nay")}</span>;
  return <span>{t("Hạn hết {0}", onDay(due, view.today))}</span>;
}

type Props = { task: Task; block?: Block; dated?: boolean };

export function TaskRow({ task, block, dated }: Props) {
  const { view, setOpen } = useWork();
  if (!view) return null;
  const over = task.status === "done" || task.status === "dropped";
  const usual = view.spaces[0]?.id;
  const space = view.spaces.find(({ id }) => id === task.space_id && id !== usual);
  const { subtasks } = task;
  const finished = subtasks.filter(({ status }) => status === "done").length;
  return (
    <li className={`row ${over ? "isdone" : ""}`} data-task={task.id}>
      <Check task={task} />
      <div className="min-w-0">
        <button type="button" className="open wrap-anywhere" onClick={() => setOpen({ kind: "task", id: task.id })}>
          <span className="t">{task.title}</span>
        </button>
        {!over && (
          <div className="meta">
            {task.urgent && <span className="tag">{t("Gấp")}</span>}
            {task.status === "doing" && <span>{t("Đang làm")}</span>}
            {task.due && <Due due={task.due} view={view} />}
            {task.status === "waiting" && task.ask_on && (
              <span>{t("Chờ {0}, hỏi lại {1}", task.waiting_for, onDay(task.ask_on, view.today))}</span>
            )}
            {space && <span>{space.name}</span>}
            {subtasks.length > 0 && (
              <span>
                {finished > 0
                  ? t("Xong {0} trên {1} việc con", finished, subtasks.length)
                  : t("{0} việc con", subtasks.length)}
              </span>
            )}
            <Tip task={task.id} />
          </div>
        )}
      </div>
      <When task={task} block={block ?? nextBlock(view, task.id)} dated={dated} />
    </li>
  );
}
