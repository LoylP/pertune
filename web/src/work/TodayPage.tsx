import { useState } from "react";

import { type Task, type Work, work } from "../api/work";
import { HourGrid } from "../calendar/HourGrid";
import { Gear, SHORTCUT } from "../Frame";
import { Icon } from "../icons";
import { language, t } from "../language";
import { Leftovers } from "./Leftovers";
import { ProposalButtons } from "./Proposals";
import { proposedTasks, taskOf, useWork } from "./state";
import { Check, Due, TaskRow, useFindTime, When } from "./TaskRow";
import { minutesOf } from "./text";
import { clock, dayNumber, length, monthOf, onDay, weekday, weekdayName } from "./time";
import { dayOf, type Timed } from "./today";

export function TodayPage() {
  const { view, problem } = useWork();
  if (!view) return <p className="list soft">{problem ? t("Không tải được. Hãy tải lại trang.") : t("Đang tải…")}</p>;
  return (
    <div className="day">
      <Tasks view={view} />
      <section className="rail" aria-label={t("Trục giờ")}>
        <HourGrid days={[view.today]} height={66} shown={view.today} />
      </section>
    </div>
  );
}

function Tasks({ view }: { view: Work }) {
  const { today, minute } = view;
  const { online } = useWork();
  const find = useFindTime();
  const day = dayOf(view);
  const count = proposedTasks(view);
  const hours = view.hours.days[weekday(today)];
  const anything =
    day.next || [day.morning, day.afternoon, day.evening, day.loose, day.ask, day.leftover].some((some) => some.length > 0);
  const loose = day.loose.filter(({ status }) => status !== "done");
  const left = day.left + day.leftover.length;

  return (
    <section className="list" aria-label={t("Việc hôm nay")}>
      <header className="date">
        <b aria-hidden="true">{dayNumber(today)}</b>
        <div>
          <h1>
            <span className="sr">{dayNumber(today)}, </span>
            {weekdayName(weekday(today))}, {monthOf(today)}
          </h1>
          <p>
            {left > 0 && `${t("Còn {0} việc.", left)} `}
            {left === 0 && anything && `${t("Xong hết việc hôm nay.")} `}
            {!hours && t("Hôm nay không phải ngày làm việc.")}
            {hours && hours[1] > minute && t("Trống {0} đến {1}.", length(view.free), clock(hours[1]))}
          </p>
        </div>
      </header>
      <Gear />
      <Overload view={view} />
      <Leftovers tasks={day.leftover} view={view} />
      {count > 0 && (
        <div className="notice">
          <p>
            {t("Có {0} giờ đề xuất trên lịch.", count)} <a href="#/week" className="linkish">{t("Xem trên lịch")}</a>
          </p>
          <ProposalButtons />
        </div>
      )}
      {!anything && <Nothing />}
      {day.next && <Next {...day.next} view={view} />}
      {day.ask.length > 0 && <Group name={t("Hỏi lại hôm nay")} tasks={day.ask} />}
      <Group name={t("Sáng")} timed={day.morning} />
      <Group name={t("Chiều")} timed={day.afternoon} />
      <Group name={t("Tối")} timed={day.evening} />
      {day.loose.length > 0 && (
        <>
          <div className="group mt-5">
            <h2 className="g !m-0">{t("Chưa có giờ")}</h2>
            {loose.length > 1 && (
              <button
                type="button"
                className="quiet"
                disabled={!online}
                onClick={() => void find(loose.map(({ id }) => id))}
              >
                {t("Xếp giờ cho cả {0} việc", loose.length)}
              </button>
            )}
          </div>
          <Rows tasks={day.loose} />
        </>
      )}
    </section>
  );
}

const Rows = ({ tasks }: { tasks: Task[] }) => (
  <ul>
    {tasks.map((task) => (
      <TaskRow key={task.id} task={task} />
    ))}
  </ul>
);

function Group({ name, timed = [], tasks = [] }: { name: string; timed?: Timed[]; tasks?: Task[] }) {
  if (timed.length + tasks.length === 0) return null;
  return (
    <>
      <h2 className="g">{name}</h2>
      <ul>
        {timed.map(({ task, block }) => (
          <TaskRow key={task.id} task={task} block={block} />
        ))}
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} />
        ))}
      </ul>
    </>
  );
}

function Next({ task, block, view }: Timed & { view: Work }) {
  const { setOpen } = useWork();
  const wait = block.start - view.minute;
  return (
    <section className="next" aria-label={t("Việc kế tiếp")} data-task={task.id}>
      <Check task={task} />
      <span className="k">{wait > 0 ? t("Tiếp theo, sau {0}", length(wait)) : t("Đang tới giờ")}</span>
      <button type="button" className="t wrap-anywhere" onClick={() => setOpen({ kind: "task", id: task.id })}>
        {task.title}
      </button>
      {(task.due || task.urgent) && (
        <span className="m flex flex-wrap gap-x-2.5">
          {task.urgent && <span className="tag">{t("Gấp")}</span>}
          {task.due && <Due due={task.due} view={view} />}
        </span>
      )}
      <When task={task} block={block} />
    </section>
  );
}

/** Says how much is missing, and which task can move without being late. */
function Overload({ view }: { view: Work }) {
  const { act, online } = useWork();
  const [kept, setKept] = useState<string>();
  const { overload: over, today } = view;
  if (!over || kept === today) return null;
  const task = over.task_id === null ? undefined : taskOf(view, over.task_id);
  const day = over.day;
  return (
    <div className="notice warn">
      <p>
        <b>{t("Hôm nay thiếu {0}.", length(over.minutes))}</b>{" "}
        {task && day
          ? t("Dời “{0}”, {1}, sang {2} thì không việc nào trễ.", task.title, length(minutesOf(task)), onDay(day, today))
          : t("Không việc nào dời được mà không trễ hạn. Thử bỏ bớt hoặc giảm thời lượng.")}
      </p>
      <div className="flex gap-2">
        <button type="button" className="quiet" onClick={() => setKept(today)}>
          {t("Giữ nguyên")}
        </button>
        {task && day && (
          <button
            type="button"
            className="btn go"
            disabled={!online}
            onClick={() =>
              void act(work.postpone(task.id, day), (done, now) => {
                const block = now?.blocks.find(({ id }) => id === done.blocks[0]);
                return {
                  text: block
                    ? t("Đã dời sang {0} lúc {1}", onDay(block.day, today), clock(block.start))
                    : t("Đã dời sang {0}, chưa tìm được giờ trống", onDay(day, today)),
                };
              })
            }
          >
            {t("Dời sang {0}", onDay(day, today))}
          </button>
        )}
      </div>
    </div>
  );
}

function Nothing() {
  const { setCapture } = useWork();
  return (
    <div className="empty" lang={language.get()}>
      <h2>{t("Hôm nay chưa có việc nào")}</h2>
      <p>{t("Ghi điều đang vướng, bằng lời thường ngày. Pertune biến nó thành việc và tìm giờ trống.")}</p>
      <button type="button" className="ask" onClick={() => setCapture({ on: true, note: false })}>
        <Icon name="plus" />
        <span>{t("Ghi điều đang vướng")}</span>
        <kbd aria-hidden="true">{SHORTCUT} K</kbd>
      </button>
    </div>
  );
}
