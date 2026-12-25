import { useEffect, useState } from "react";

import type { Work } from "../api/work";
import { Gear } from "../Frame";
import { Icon } from "../icons";
import { t } from "../language";
import { route } from "../route";
import { ProposalButtons } from "../work/Proposals";
import { proposals, proposedTasks, useWork } from "../work/state";
import { addDays, dayNumber, guessToday, monday, monthOf, shortWeekday, weekday, weekdayName } from "../work/time";
import { HourGrid } from "./HourGrid";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The day in the address is the one a phone shows. */
export function WeekPage({ address }: { address: string }) {
  const { view, problem, show } = useWork();
  const today = view?.today ?? guessToday();
  const asked = address.split("/")[2] ?? "";
  const real = DAY.test(asked) && !Number.isNaN(Date.parse(asked));
  // Without one, it follows the calendar.
  const day = real ? asked : today;
  useEffect(() => show(day), [show, day]);
  if (!view) return <p className="pad soft">{problem ? t("Không tải được. Hãy tải lại trang.") : t("Đang tải…")}</p>;
  return <Week view={view} day={day} />;
}

function Week({ view, day }: { view: Work; day: string }) {
  const { setOpen } = useWork();
  const [shown, setShown] = useState(day);
  const [asked, setAsked] = useState(day);
  if (asked !== day) {
    setAsked(day);
    setShown(day);
  }
  const { today } = view;
  const first = monday(day);
  const days = Array.from({ length: 7 }, (_, at) => addDays(first, at));
  const count = proposedTasks(view);
  const go = (weeks: number) => route.go(`#/week/${addDays(day, weeks * 7)}`);
  const guessed = new Set(proposals(view).map((block) => block.day));
  const month = monthOf(days[3] ?? day);

  return (
    <div className="pad wk">
      <div className="bar">
        <h1>
          {first === monday(today)
            ? t("{0}, tuần này", month.charAt(0).toUpperCase() + month.slice(1))
            : t("Tuần {0}/{1} đến {2}/{3}", dayNumber(first), Number(first.slice(5, 7)), dayNumber(days[6] ?? day), Number((days[6] ?? day).slice(5, 7)))}
        </h1>
        <div className="weekbar flex items-center gap-1">
          <button type="button" className="quiet" aria-label={t("Tuần trước")} onClick={() => go(-1)}>
            <Icon name="back" />
          </button>
          <button type="button" className="quiet" onClick={() => route.go("#/week")}>
            {t("Hôm nay")}
          </button>
          <button type="button" className="quiet" aria-label={t("Tuần sau")} onClick={() => go(1)}>
            <Icon name="forward" />
          </button>
          <button type="button" className="quiet" onClick={() => setOpen({ kind: "fixed" })}>
            {t("Thêm giờ cố định")}
          </button>
        </div>
      </div>
      <Gear />
      {count > 0 && (
        <div className="notice">
          <p>{t("Có {0} giờ đề xuất trên lịch. Kéo để đổi, bấm để xem lý do.", count)}</p>
          <ProposalButtons />
        </div>
      )}
      <div className="pick" role="group" aria-label={t("Chọn ngày")}>
        {days.map((one, at) => (
          <button
            key={one}
            type="button"
            aria-pressed={one === shown}
            className={guessed.has(one) ? "has" : ""}
            onClick={() => setShown(one)}
          >
            <span className="sr">{weekdayName(at)}</span>
            <span aria-hidden="true">{shortWeekday(at)}</span>
            <b>{dayNumber(one)}</b>
            {guessed.has(one) && <span className="sr">{t("có giờ đề xuất")}</span>}
          </button>
        ))}
      </div>
      <div className="days" aria-hidden="true">
        <span />
        {days.map((one) => (
          <div key={one} className={one === today ? "on" : ""}>
            {shortWeekday(weekday(one))}
            <b>{dayNumber(one)}</b>
          </div>
        ))}
      </div>
      <HourGrid days={days} height={54} shown={shown} week />
    </div>
  );
}
