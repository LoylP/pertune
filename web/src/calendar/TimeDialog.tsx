import { type FormEvent, useState } from "react";

import { type Block, type Task, work } from "../api/work";
import { t } from "../language";
import { Dialog } from "../work/Dialog";
import { blockOf, taskOf, useWork } from "../work/state";
import { reason } from "../work/text";
import { clock, onDay } from "../work/time";
import { DaySelect, nextQuarter, StartSelect } from "./selects";

type Props = { block?: number; task?: number; close: () => void };

/** When one task happens: why the rules chose that, and another time if the user wants one. */
export function TimeDialog({ block: id, task: chosen, close }: Props) {
  const { view } = useWork();
  const block = blockOf(view, id);
  const task = taskOf(view, block?.task_id ?? chosen ?? -1);
  if (!view || !task) return null;
  return (
    <Dialog label={t("Giờ cho “{0}”", task.title)} close={close}>
      <Edit block={block} task={task} close={close} />
    </Dialog>
  );
}

function Edit({ block, task, close }: { block: Block | undefined; task: Task; close: () => void }) {
  const { view, act, online } = useWork();
  const today = view?.today ?? "";
  const soon = nextQuarter(view?.minute ?? 0);
  const wanted = task.day && task.day > today ? task.day : today;
  const [day, setDay] = useState(block?.day ?? wanted);
  const [start, setStart] = useState(block?.start ?? (wanted === today ? soon : (view?.hours.days[0]?.[0] ?? soon)));
  const same = block?.day === day && block.start === start;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (same && block.accepted) return close();
    const done = await act(
      same ? work.accept([block.id]) : work.place(task.id, day, start, block?.id),
      () => ({ text: same ? t("Đã nhận giờ") : t("Đã xếp {0} lúc {1}", onDay(day, today), clock(start)) }),
    );
    if (done) close();
  }

  async function drop() {
    if (block && (await act(work.drop([block.id]), () => ({ text: t("Đã bỏ giờ. Việc vẫn còn.") })))) close();
  }

  return (
    <>
      <h2 className="wrap-anywhere">{task.title}</h2>
      {block && <p>{block.reasons.map((one) => reason(one, today)).join(" ")}</p>}
      <form className="form" onSubmit={(event) => void save(event)}>
        <DaySelect label={t("Ngày")} value={day} today={today} change={setDay} />
        <StartSelect label={t("Bắt đầu")} value={start} change={setStart} />
        <div className="bar full">
          <button className="btn go" disabled={!online}>
            {block && !block.accepted && same ? t("Nhận giờ này") : t("Lưu")}
          </button>
          {block && (
            <button type="button" className="quiet" disabled={!online} onClick={() => void drop()}>
              {t("Bỏ giờ")}
            </button>
          )}
          <button type="button" className="quiet" onClick={close}>
            {t("Đóng")}
          </button>
        </div>
      </form>
    </>
  );
}
