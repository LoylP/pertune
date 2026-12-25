import { type FormEvent, useState } from "react";

import { type Meeting, work } from "../api/work";
import { t } from "../language";
import { Dialog } from "../work/Dialog";
import { useWork } from "../work/state";
import { onDay, weekday, weekdayName } from "../work/time";
import { LengthSelect, StartSelect, Weekdays } from "./selects";

/** A block that comes back every week, such as a meeting or lunch. */
export function MeetingDialog({ id, day, close }: { id: number; day: string; close: () => void }) {
  const { view } = useWork();
  const meeting = view?.meetings.find((one) => one.fixed_id === id && one.day === day);
  // Gone, for example after this day was skipped.
  if (!view || !meeting) return null;
  return (
    <Dialog label={meeting.title} close={close}>
      <Edit meeting={meeting} today={view.today} close={close} />
    </Dialog>
  );
}

function Edit({ meeting, today, close }: { meeting: Meeting; today: string; close: () => void }) {
  const { act, online } = useWork();
  const { fixed_id, day } = meeting;
  const at = weekday(day);
  const [title, setTitle] = useState(meeting.title);
  const [start, setStart] = useState(meeting.start);
  const [minutes, setMinutes] = useState(meeting.minutes);

  const finish = async (request: ReturnType<typeof work.deleteFixed>, text: string) => {
    if (await act(request, () => ({ text }))) close();
  };

  function save(event: FormEvent) {
    event.preventDefault();
    void finish(work.changeFixed(fixed_id, { title, weekday: at, start, minutes }), t("Đã lưu cho mọi tuần"));
  }

  return (
    <>
      <h2 className="wrap-anywhere">{meeting.title}</h2>
      <p>{t("Giờ cố định, lặp lại hằng tuần vào {0}. Pertune không xếp việc vào đây.", weekdayName(at))}</p>
      <form className="form" onSubmit={save}>
        <label className="full">
          {t("Tên")}
          <input className="field" value={title} maxLength={300} required onChange={(event) => setTitle(event.target.value)} />
        </label>
        <StartSelect label={t("Bắt đầu")} value={start} change={setStart} />
        <LengthSelect label={t("Thời lượng")} value={minutes} change={setMinutes} />
        <div className="bar full">
          <button className="btn go" disabled={!online}>
            {t("Lưu")}
          </button>
          <button
            type="button"
            className="quiet"
            disabled={!online}
            onClick={() => void finish(work.skipFixed(fixed_id, day, true), t("Đã bỏ riêng {0}", onDay(day, today)))}
          >
            {t("Bỏ riêng ngày này")}
          </button>
          <button
            type="button"
            className="quiet"
            disabled={!online}
            onClick={() => void finish(work.deleteFixed(fixed_id), t("Đã xoá giờ cố định"))}
          >
            {t("Xoá mọi tuần")}
          </button>
          <button type="button" className="quiet" onClick={close}>
            {t("Đóng")}
          </button>
        </div>
      </form>
    </>
  );
}

const WORKDAYS = [0, 1, 2, 3, 4];

export function NewMeeting({ close }: { close: () => void }) {
  const { act, online } = useWork();
  const [title, setTitle] = useState("");
  const [days, setDays] = useState(WORKDAYS);
  const [start, setStart] = useState(12 * 60);
  const [minutes, setMinutes] = useState(60);

  async function save(event: FormEvent) {
    event.preventDefault();
    const done = await act(work.addFixed({ title, weekdays: days, start, minutes }), () => ({ text: t("Đã thêm giờ cố định") }));
    if (done) close();
  }

  return (
    <Dialog label={t("Thêm giờ cố định")} close={close}>
      <h2>{t("Thêm giờ cố định")}</h2>
      <p>{t("Họp hằng tuần, nghỉ trưa, giờ học. Pertune không xếp việc vào đây.")}</p>
      <form className="form" onSubmit={(event) => void save(event)}>
        <label className="full">
          {t("Tên")}
          <input
            className="field"
            autoFocus
            value={title}
            maxLength={300}
            placeholder={t("Nghỉ trưa")}
            required
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <StartSelect label={t("Bắt đầu")} value={start} change={setStart} />
        <LengthSelect label={t("Thời lượng")} value={minutes} change={setMinutes} />
        <Weekdays chosen={days} change={setDays} />
        <div className="bar full">
          <button className="btn go" disabled={!online || days.length === 0}>
            {t("Thêm")}
          </button>
          <button type="button" className="quiet" onClick={close}>
            {t("Đóng")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
