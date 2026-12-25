import { useEffect, useState } from "react";

import { type Fixed, type Hours, work } from "../api/work";
import { StartSelect } from "../calendar/selects";
import { t } from "../language";
import { Button, Panel, Problem } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";
import { useWork } from "../work/state";
import { explainWork } from "../work/text";
import { clock, dayName, length, weekdayName } from "../work/time";

const USUAL: [number, number] = [8 * 60, 17 * 60];

/** When Pertune may propose times, and what comes back every week. */
export function HoursSection() {
  const { data, problem } = useOnce(work.hours);
  return (
    <>
      <Panel id="hours" title={t("Giờ làm việc")} note={t("Pertune chỉ đề xuất giờ trong khoảng này. Bạn vẫn tự kéo việc ra ngoài được.")}>
        {problem && <Problem>{explainWork(problem)}</Problem>}
        {data && <Days hours={data} />}
      </Panel>
      <FixedList />
    </>
  );
}

function Days({ hours }: { hours: Hours }) {
  const { reload } = useWork();
  const { busy, problem, run } = useAction();
  const [days, setDays] = useState(hours.days);
  const [saved, setSaved] = useState(false);
  const wrong = days.some((day) => day && day[0] >= day[1]);

  function set(at: number, day: Hours["days"][number]) {
    setSaved(false);
    setDays(days.map((old, index) => (index === at ? day : old)));
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(
          () => work.saveHours({ days }),
          () => {
            setSaved(true);
            void reload();
          },
        );
      }}
    >
      <div className="grid gap-1">
        {days.map((day, at) => (
          <div key={at} role="group" aria-label={weekdayName(at)} className="flex min-h-13 flex-wrap items-center gap-x-4 gap-y-1">
            <label className="flex w-32 items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-pine"
                checked={day !== null}
                onChange={(event) => set(at, event.target.checked ? USUAL : null)}
              />
              {weekdayName(at)}
            </label>
            {day ? (
              <span className="hourpair flex items-center gap-2">
                <StartSelect bare label={t("Từ")} value={day[0]} change={(from) => set(at, [from, day[1]])} />
                <span aria-hidden="true">{t("đến")}</span>
                <StartSelect bare label={t("Đến")} value={day[1]} change={(to) => set(at, [day[0], to])} />
              </span>
            ) : (
              <span className="soft small">{t("Nghỉ")}</span>
            )}
          </div>
        ))}
      </div>
      {wrong && <Problem>{t("Giờ kết thúc phải sau giờ bắt đầu.")}</Problem>}
      {problem && <Problem>{explainWork(problem)}</Problem>}
      <div className="mt-4 flex items-center gap-3">
        <Button type="submit" disabled={busy || wrong}>
          {t("Lưu")}
        </Button>
        <span role="status" className="text-sm">
          {saved && t("Đã lưu. Giờ đã nhận không đổi.")}
        </span>
      </div>
    </form>
  );
}

function FixedList() {
  const { view, act, setOpen } = useWork();
  const [fixed, setFixed] = useState<Fixed[]>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    void work.fixed().then((result) => {
      setProblem(result.problem);
      if (result.data) setFixed(result.data);
    });
  }, [view]);
  const today = view?.today ?? "";
  return (
    <Panel
      id="fixed"
      title={t("Giờ cố định")}
      note={t("Họp, nghỉ trưa, giờ học. Lặp lại mỗi tuần, và Pertune không xếp việc vào đây.")}
    >
      {problem && <Problem>{explainWork(problem)}</Problem>}
      {fixed?.length === 0 && <p className="soft">{t("Chưa có giờ cố định nào.")}</p>}
      <ul>
        {fixed?.map((one) => (
          <li key={one.id} className="flex flex-wrap items-center gap-x-3 border-b border-rule py-2">
            <span className="min-w-0 flex-1 wrap-anywhere">
              {one.title}
              <span className="small soft block">
                {weekdayName(one.weekday)}, {clock(one.start)}, {length(one.minutes)}
              </span>
              {one.skipped
                .filter((day) => day >= today)
                .map((day) => (
                  <span key={day} className="small soft block">
                    {t("Bỏ riêng {0}.", dayName(day))}{" "}
                    <button
                      type="button"
                      className="linkish"
                      onClick={() => void act(work.skipFixed(one.id, day, false), () => ({ text: t("Đã lấy lại") }))}
                    >
                      {t("Lấy lại")}
                    </button>
                  </span>
                ))}
            </span>
            <button
              type="button"
              className="quiet"
              aria-label={t("Xoá {0}, {1}", one.title, weekdayName(one.weekday))}
              onClick={() => void act(work.deleteFixed(one.id), () => ({ text: t("Đã xoá giờ cố định") }))}
            >
              {t("Xoá")}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Button onClick={() => setOpen({ kind: "fixed" })}>{t("Thêm giờ cố định")}</Button>
      </div>
      <p className="soft small mt-3">{t("Muốn đổi giờ, bấm vào khối đó trên Lịch.")}</p>
    </Panel>
  );
}
