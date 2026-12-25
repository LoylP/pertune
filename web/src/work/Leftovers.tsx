import { type Task, type Work, work } from "../api/work";
import { t } from "../language";
import { useWork } from "./state";
import { addDays, clock, dayName, onDay } from "./time";

const DAYS_AHEAD = 14;

/** Asked once a day about each task that an earlier day left behind. */
export function Leftovers({ tasks, view }: { tasks: Task[]; view: Work }) {
  if (tasks.length === 0) return null;
  return (
    <section className="notice" aria-labelledby="leftovers">
      <div className="w-full">
        <h2 id="leftovers">
          {tasks.length === 1 ? t("Hôm trước còn một việc chưa xong") : t("Hôm trước còn {0} việc chưa xong", tasks.length)}
        </h2>
        <ul>
          {tasks.map((task) => (
            <Leftover key={task.id} task={task} view={view} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Leftover({ task, view }: { task: Task; view: Work }) {
  const { act, setOpen, online } = useWork();
  const { today } = view;

  const move = (day: string) =>
    void act(work.postpone(task.id, day), (done, now) => {
      const block = now?.blocks.find(({ id }) => id === done.blocks[0]);
      return {
        text: block
          ? t("Đã dời sang {0} lúc {1}", onDay(block.day, today), clock(block.start))
          : t("Đã dời sang {0}, chưa tìm được giờ trống", onDay(day, today)),
      };
    });

  return (
    <li className="mt-3 border-t border-rule pt-3">
      <p className="font-semibold wrap-anywhere">{task.title}</p>
      <div className="bar mt-1.5 !gap-1.5">
        <button type="button" className="btn s" disabled={!online} onClick={() => move(today)}>
          {t("Làm hôm nay")}
        </button>
        <label>
          <span className="sr">{t("Dời “{0}” sang ngày khác", task.title)}</span>
          <select
            className="quiet cursor-pointer"
            value=""
            disabled={!online}
            onChange={(event) => event.target.value && move(event.target.value)}
          >
            <option value="">{t("Ngày khác…")}</option>
            {Array.from({ length: DAYS_AHEAD }, (_, at) => addDays(today, at + 1)).map((day) => (
              <option key={day} value={day}>
                {dayName(day)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="quiet" onClick={() => setOpen({ kind: "task", id: task.id })}>
          {t("Chia nhỏ")}
        </button>
        <button
          type="button"
          className="quiet"
          disabled={!online}
          onClick={() => void act(work.setStatus(task.id, "dropped"), () => ({ text: t("Đã bỏ việc này") }))}
        >
          {t("Bỏ")}
        </button>
        <button
          type="button"
          className="quiet"
          disabled={!online}
          onClick={() => void act(work.later(task.id), () => ({ text: t("Để đó. Mai Pertune hỏi lại.") }))}
        >
          {t("Để đó")}
        </button>
      </div>
    </li>
  );
}
