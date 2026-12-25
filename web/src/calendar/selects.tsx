import { t } from "../language";
import { addDays, clock, dayTitle, length, lengths, shortWeekday, weekdayName } from "../work/time";
import { STEP } from "./place";

const DAYS_AHEAD = 14;

/** Today and the next two weeks, and the day it has now. */
export const daysToChoose = (today: string, own?: string | null): string[] =>
  [...new Set([...Array.from({ length: DAYS_AHEAD }, (_, at) => addDays(today, at)), ...(own ? [own] : [])])].sort();

/** The next quarter of an hour, but still today. */
export const nextQuarter = (minute: number) => Math.min(24 * 60 - STEP, Math.ceil((minute + 1) / STEP) * STEP);

type DayProps = { label: string; value: string; today: string; change: (day: string) => void };

export function DaySelect({ label, value, today, change }: DayProps) {
  return (
    <label>
      {label}
      <select className="field" value={value} onChange={(event) => change(event.target.value)}>
        {daysToChoose(today, value).map((day) => (
          <option key={day} value={day}>
            {dayTitle(day, today)}
          </option>
        ))}
      </select>
    </label>
  );
}

type NumberProps = { label: string; value: number; change: (value: number) => void };
/** `bare`: the page around it already says what it is. */
type StartProps = NumberProps & { bare?: boolean };

export function StartSelect({ label, value, change, bare = false }: StartProps) {
  const all = [...new Set([...Array.from({ length: (24 * 60) / STEP }, (_, at) => at * STEP), value])].sort((a, b) => a - b);
  return (
    <label>
      {bare ? <span className="sr">{label}</span> : label}
      <select className="field" value={value} onChange={(event) => change(Number(event.target.value))}>
        {all.map((minute) => (
          <option key={minute} value={minute}>
            {clock(minute)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LengthSelect({ label, value, change }: NumberProps) {
  return (
    <label>
      {label}
      <select className="field" value={value} onChange={(event) => change(Number(event.target.value))}>
        {lengths(value).map((minutes) => (
          <option key={minutes} value={minutes}>
            {length(minutes)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Weekdays({ chosen, change }: { chosen: number[]; change: (days: number[]) => void }) {
  return (
    <fieldset className="full">
      <legend className="mb-1 text-sm text-muted">{t("Lặp lại mỗi tuần vào")}</legend>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: 7 }, (_, at) => at).map((at) => (
          <button
            key={at}
            type="button"
            className="quiet pick1"
            aria-pressed={chosen.includes(at)}
            aria-label={weekdayName(at)}
            onClick={() => change(chosen.includes(at) ? chosen.filter((one) => one !== at) : [...chosen, at].sort())}
          >
            {shortWeekday(at)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
