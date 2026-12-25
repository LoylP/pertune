import { useEffect, useState } from "react";

import { type Status, type Task, work } from "../api/work";
import { Gear } from "../Frame";
import { t, type Words } from "../language";
import { nextBlock, useWork } from "./state";
import { TaskRow } from "./TaskRow";
import { explainWork, STATUSES } from "./text";
import { needed } from "./today";
import { length } from "./time";

const SEARCH_AFTER_MS = 200;
const FILTERS = Object.keys(STATUSES) as Status[];

export function TasksPage() {
  const { view } = useWork();
  const [space, setSpace] = useState<number>();
  const [status, setStatus] = useState<Status>();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Task[]>();
  const [problem, setProblem] = useState<string>();
  const looking = search.trim() !== "" || status !== undefined;

  // The open tasks are in the view. Everything older is asked for.
  useEffect(() => {
    if (!looking) return;
    let here = true;
    const timer = setTimeout(
      () =>
        void work.tasks({ search: search.trim(), space, status }).then((result) => {
          if (!here) return;
          setProblem(result.problem);
          if (result.data) setFound(result.data);
        }),
      SEARCH_AFTER_MS,
    );
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [looking, search, space, status, view]);

  const inSpace = view?.tasks.filter((task) => space === undefined || task.space_id === space) ?? [];
  const waited = inSpace.filter((task) => task.status === "waiting");
  return (
    <div className="list">
      <h1>{t("Việc")}</h1>
      <Gear />
      <div className="bar mt-4">
        <input
          type="search"
          className="field !w-auto min-w-0 flex-[1_1_220px]"
          aria-label={t("Tìm việc")}
          placeholder={t("Tìm việc, kể cả việc đã xong")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="field !w-auto"
          aria-label={t("Trạng thái")}
          value={status ?? ""}
          onChange={(event) => setStatus((event.target.value || undefined) as Status | undefined)}
        >
          <option value="">{t("Mọi trạng thái")}</option>
          {FILTERS.map((id) => (
            <option key={id} value={id}>
              {t(STATUSES[id])}
            </option>
          ))}
        </select>
      </div>
      {view && view.spaces.length > 1 && (
        <div role="group" aria-label={t("Không gian")} className="mt-3 flex flex-wrap gap-1">
          {[{ id: undefined, name: t("Tất cả") }, ...view.spaces].map(({ id, name }) => (
            <button
              key={id ?? 0}
              type="button"
              className="quiet pick1"
              aria-pressed={space === id}
              onClick={() => setSpace(id)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {problem && looking && (
        <p role="alert" className="bad mt-6">
          {explainWork(problem)}
        </p>
      )}
      {!view && <p className="soft mt-6">{t("Đang tải…")}</p>}
      {looking && found && <Rows name={t("Kết quả")} tasks={found} />}
      {looking && found?.length === 0 && <p className="soft mt-6">{t("Không có việc nào khớp.")}</p>}
      {!looking && view && (
        <>
          {groups(inSpace, view.today, (task) => nextBlock(view, task.id)?.day).map(([name, tasks]) => (
            <Rows key={name} name={t(name)} tasks={tasks} timed />
          ))}
          <Rows name={t("Đang chờ người khác")} tasks={waited} />
          <Rows name={t("Xong gần đây")} tasks={inSpace.filter((task) => task.status === "done")} />
          {inSpace.length === 0 && <p className="soft mt-6">{t("Chưa có việc nào ở đây. Bấm Ghi nhanh để thêm.")}</p>}
        </>
      )}
    </div>
  );
}

/** By when they are for. The day of a block counts more than the day the user wished for. */
function groups(tasks: Task[], today: string, on: (task: Task) => string | undefined): [Words, Task[]][] {
  const [now, later, never]: Task[][] = [[], [], []];
  for (const task of tasks) {
    if (task.status !== "todo" && task.status !== "doing") continue;
    const day = on(task) ?? task.day ?? task.due;
    (day === null ? never : day <= today ? now : later)?.push(task);
  }
  const by = (task: Task) => on(task) ?? task.day ?? task.due ?? "";
  later?.sort((a, b) => by(a).localeCompare(by(b)));
  return [
    ["Hôm nay", now ?? []],
    ["Sắp tới", later ?? []],
    ["Chưa định ngày", never ?? []],
  ];
}

function Rows({ name, tasks, timed }: { name: string; tasks: Task[]; timed?: boolean }) {
  const { view } = useWork();
  if (tasks.length === 0) return null;
  const minutes = needed(tasks);
  return (
    <section aria-label={name}>
      <div className="group mt-6">
        <h2 className="g !m-0">{name}</h2>
        {timed && minutes > 0 && (
          <span className="small soft">{t("khoảng {0}", length(minutes))}</span>
        )}
      </div>
      <ul>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} block={view && nextBlock(view, task.id)} dated />
        ))}
      </ul>
    </section>
  );
}
