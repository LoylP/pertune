import { useState } from "react";

import { assist, type Match } from "../api/assist";
import { t } from "../language";
import { Dialog } from "../work/Dialog";
import { taskOf, useWork } from "../work/state";
import { explainWork, isOpen } from "../work/text";
import { CostLine, Exactly, NotReady, Running, useSend } from "./parts";
import { matchFor, useAssist, useHelp } from "./state";
import { sourceOf } from "./text";

/** Beside the news: which of it helps with the user's own work. Claude reads once, when asked. */
export function NewsSide({ empty }: { empty: boolean }) {
  const { view } = useWork();
  const { claude, usable } = useAssist();
  const { data: help } = useHelp(assist.news, "news/0");
  const [asking, setAsking] = useState<number[]>();
  if (!help || !claude || !view) return null;

  const open = view.tasks.filter((task) => isOpen(task) && task.parent_id === null).map(({ id }) => id);
  const fresh = help.matches.filter((match) => match.state === "new");
  const taken = help.matches.filter((match) => match.state === "taken").length;
  const { run } = help;
  const going = run?.state === "running";
  return (
    <>
      {going && <Running run={run} claude={t("Claude đang đọc bản tin")} />}
      {!going && !help.read && !usable && (
        <div className="ghost">
          <NotReady>
            <p>{t("Bản tin vẫn tự lấy và đọc được. Phần dịch tiêu đề và ghép với việc cần Claude Code.")}</p>
          </NotReady>
        </div>
      )}
      {!going && !help.read && usable && (
        <div className={fresh.length > 0 ? "ghost some" : "ghost"}>
          {run?.state === "failed" && (
            <p role="alert">
              <b className="bad">{explainWork(run.problem ?? "")}</b> {t("Bản tin còn nguyên.")}
            </p>
          )}
          {run?.state === "stopped" && <p>{t("Đã dừng. Phần đã chạy có thể vẫn tính token.")}</p>}
          <h2>{t("Tin nào giúp được việc của bạn?")}</h2>
          <p>{t("Claude đọc bản tin hôm nay một lần, dịch tiêu đề và chỉ ra tin nào dùng được cho việc nào.")}</p>
          <button type="button" className="btn go" disabled={empty} onClick={() => setAsking(open)}>
            {t("Đọc giúp tôi")}
          </button>
          <p className="small soft">{empty ? t("Lấy tin về trước đã.") : t("Bạn xem trước những gì được gửi.")}</p>
        </div>
      )}
      {fresh.length > 0 && (
        <>
          <div className="gh">
            <h2>{t("Giúp được việc của bạn")}</h2>
          </div>
          <ul>
            {fresh.map((match) => (
              <Hit key={match.id} match={match} />
            ))}
          </ul>
        </>
      )}
      {!going && help.read && (
        <div className="grid gap-3">
          {fresh.length === 0 && (
            <p>
              {taken > 0
                ? t("Đã thêm {0} gợi ý vào việc.", taken)
                : t("Hôm nay không có tin nào giúp được việc đang mở.")}
            </p>
          )}
          {help.none > 0 && fresh.length + taken > 0 && (
            <p className="small soft">{t("{0} việc khác không có tin nào hợp.", help.none)}</p>
          )}
          {help.waiting.length > 0 && usable && (
            <p className="small soft">
              {t("{0} việc chưa được ghép với bản tin hôm nay.", help.waiting.length)}{" "}
              <button type="button" className="linkish" onClick={() => setAsking(help.waiting)}>
                {t("Đọc tiếp cho các việc này")}
              </button>
            </p>
          )}
        </div>
      )}
      {asking && <SendNews tasks={asking} close={() => setAsking(undefined)} />}
    </>
  );
}

/** Which tasks go along. Their notes, people and dates never do. */
function SendNews({ tasks, close }: { tasks: number[]; close: () => void }) {
  const { view, online } = useWork();
  const [chosen, setChosen] = useState(tasks);
  const { data: help } = useHelp(assist.news, "news/0");
  const wanted = tasks.filter((id) => chosen.includes(id));
  const cost = useSend({ job: "news", tasks: wanted }, close);
  return (
    <Dialog label={t("Gửi tới Claude")} close={close}>
      <h2>{t("Gửi tới Claude")}</h2>
      <p className="soft">
        {t("Claude Code trên máy bạn sẽ gửi tới Anthropic tên việc và việc con được chọn, cùng tin hôm nay và các cách làm có sẵn.")}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          cost.go();
        }}
      >
        <ul className="sendl" aria-label={t("Việc gửi đi")}>
          {tasks.map((id) => {
            const task = taskOf(view, id);
            if (!task) return null;
            const below = task.subtasks.filter(({ status }) => status === "todo").map(({ title }) => title);
            return (
              <li key={id}>
                <label>
                  <input
                    type="checkbox"
                    checked={chosen.includes(id)}
                    onChange={(event) =>
                      setChosen(event.target.checked ? [...chosen, id] : chosen.filter((one) => one !== id))
                    }
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {task.title}
                    {below.length > 0 && <span className="small soft block">{below.join(", ")}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {tasks.length === 0 && <p className="soft">{t("Bạn chưa có việc nào đang mở, nên Claude chỉ dịch tiêu đề.")}</p>}
        <CostLine {...cost} />
        <Exactly preview={cost.shown} />
        <div className="bar !mt-3">
          <button className="btn go" disabled={!online || !cost.ready || help?.run?.state === "running"}>
            {t("Gửi")}
          </button>
          <button type="button" className="quiet" onClick={close}>
            {t("Thôi")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Hit({ match }: { match: Match }) {
  const { view, setOpen } = useWork();
  return (
    <li className="card hit">
      <button type="button" className="who" onClick={() => setOpen({ kind: "match", id: match.id })}>
        <span className="small soft">{t("Cho việc")}</span>
        <b className="wrap-anywhere">{taskOf(view, match.task)?.title}</b>
      </button>
      <p className="wrap-anywhere">{match.why}</p>
      <p className="small soft wrap-anywhere">{sourceOf(match)}</p>
      <div className="bar">
        <Decide match={match} />
      </div>
    </li>
  );
}

function Decide({ match, done }: { match: Match; done?: () => void }) {
  const { act, online, setOpen } = useWork();
  return (
    <>
      <button
        type="button"
        className={done ? "btn go" : "btn s"}
        disabled={!online}
        onClick={() => {
          done?.();
          void act(assist.take([match.id]), () => ({
            text: t("Đã thêm bước đầu tiên vào việc con"),
            actions: [{ name: t("Xem"), run: () => setOpen({ kind: "task", id: match.task }) }],
          }));
        }}
      >
        {t("Thêm vào việc")}
      </button>
      <button
        type="button"
        className="quiet"
        disabled={!online}
        onClick={() => {
          done?.();
          void act(assist.drop(match.id), () => ({ text: t("Sẽ không gợi ý lại tin này cho việc này") }));
        }}
      >
        {t("Không hợp")}
      </button>
    </>
  );
}

/** One suggestion, with where it comes from. */
export function MatchDialog({ id, close }: { id: number; close: () => void }) {
  const { view } = useWork();
  const { news } = useAssist();
  const match = news?.matches.find((one) => one.id === id);
  if (!match) return null;
  const { way, link, ref, source } = match;
  return (
    <Dialog label={match.title} close={close}>
      <p className="small soft wrap-anywhere">{t("Gợi ý cho “{0}”", taskOf(view, match.task)?.title ?? "")}</p>
      <h2 className="wrap-anywhere">{match.title}</h2>
      <p className="wrap-anywhere">{match.why}</p>
      <p className="mt-3 wrap-anywhere">
        <b>{t("Bước đầu tiên:")}</b> {match.step}
      </p>
      <p className="small soft mt-3">
        {way ? t("Claude viết từ cách làm có sẵn. Chưa kiểm chứng.") : t("Claude viết từ bài của {0}. Chưa kiểm chứng.", source)}{" "}
        {way ? (
          <a className="linkish" href={`#/news/ways/${ref}`} onClick={close}>
            {t("Xem các bước")}
          </a>
        ) : (
          <a className="linkish" href={link} target="_blank" rel="noreferrer">
            {t("Mở bài gốc")}
          </a>
        )}
      </p>
      <div className="bar !mt-4">
        <Decide match={match} done={close} />
        <button type="button" className="quiet" onClick={close}>
          {t("Đóng")}
        </button>
      </div>
    </Dialog>
  );
}

/** Beside a task: something in the news may help with it. */
export function Tip({ task }: { task: number }) {
  const { news } = useAssist();
  const { setOpen } = useWork();
  const match = matchFor(news, task);
  if (!match) return null;
  return (
    <button type="button" className="tip" onClick={() => setOpen({ kind: "match", id: match.id })}>
      {t("Có gợi ý từ bản tin")}
    </button>
  );
}
