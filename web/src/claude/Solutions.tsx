import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { assist, type FoundPage, type TaskHelp, type Way, type Wish } from "../api/assist";
import { type Task, work } from "../api/work";
import { Icon } from "../icons";
import { t } from "../language";
import { useWork } from "../work/state";
import { explainWork } from "../work/text";
import { moment } from "../work/time";
import { CostLine, Exactly, NotReady, Running, useSend } from "./parts";
import { useAssist, useHelp } from "./state";
import { seconds, tokens } from "./text";

const useTaskHelp = (id: number) => useHelp(() => assist.task(id), `solve/${id}`);

/** The part of a task that leads to ways to solve it. */
export function SolutionsPart({ task, open }: { task: Task; open: () => void }) {
  const { claude, usable } = useAssist();
  const { view } = useWork();
  const { data: help } = useTaskHelp(task.id);
  if (!help || !claude) return null;
  const { run, ways } = help;
  const today = view?.today ?? "";
  if (run) {
    return (
      <>
        <p className="small soft mt-1">
          {run.state === "running" ? t("Claude đang soạn.") : t("{0} hướng, {1}.", ways.length, moment(run.started_at, today).toLowerCase())}
        </p>
        <button type="button" className="btn mt-2" onClick={open}>
          {t("Xem lại")}
        </button>
      </>
    );
  }
  return (
    <div className="mt-1 grid justify-items-start gap-2.5">
      {usable ? (
        <>
          <p className="soft">{t("Claude gợi ý tối đa 3 hướng, mỗi hướng có bước đầu làm được ngay. Chỉ chạy khi bạn bấm gửi.")}</p>
          <button type="button" className="btn" onClick={open}>
            {t("Tìm hướng giải quyết")}
          </button>
        </>
      ) : (
        <>
          <NotReady />
          <button type="button" className="quiet -ml-2.5" onClick={open}>
            {t("Tự tìm nguồn, không dùng AI")}
          </button>
        </>
      )}
    </div>
  );
}

/** Ways to solve one task, and pages about it. Nothing is added until the user says so. */
export function Solutions({ task, back }: { task: Task; back: () => void }) {
  const { usable } = useAssist();
  const { data: help, problem, reload } = useTaskHelp(task.id);
  // The user wants to send again, although there is an answer.
  const [again, setAgain] = useState(false);
  const sent = () => {
    setAgain(false);
    reload();
  };
  const top = (
    <button type="button" className="quiet -mt-2 mb-2 -ml-2.5 inline-flex items-center gap-1" onClick={back}>
      <Icon name="back" size={18} />
      {t("Về việc này")}
    </button>
  );
  if (!help) {
    return (
      <>
        {top}
        <p>{problem ? explainWork(problem) : t("Đang tải…")}</p>
      </>
    );
  }
  const { run, ways, questions } = help;
  if (run?.state === "running") {
    return (
      <>
        {top}
        <Heading>{t("Hướng giải quyết")}</Heading>
        <Running run={run} claude={t("Claude đang soạn hướng {0}", Math.min(ways.length + 1, 3))} />
        <Ways ways={ways} />
      </>
    );
  }
  if (!run || again) {
    return (
      <>
        {top}
        {usable ? (
          <SendForm task={task} help={help} sent={sent} close={again ? () => setAgain(false) : back} />
        ) : (
          <>
            <Heading>{t("Hướng giải quyết")}</Heading>
            <NotReady />
            <Sources task={task} help={help} />
          </>
        )}
      </>
    );
  }
  if (run.state === "done" && questions.length > 0 && ways.length === 0) {
    return (
      <>
        {top}
        <Answers key={run.id} task={task} help={help} sent={sent} close={back} />
      </>
    );
  }
  return (
    <>
      {top}
      <Heading>{t("Hướng giải quyết")}</Heading>
      {run.state === "done" ? (
        <p className="small soft">
          {t("Theo hiểu biết của Claude, chưa có nguồn. {0}, {1}.", tokens(run), seconds(run.seconds))}
        </p>
      ) : (
        <div className="run">
          <p>
            {run.state === "stopped" ? (
              <b>{t("Đã dừng.")}</b>
            ) : (
              <b className="bad" role="alert">
                {run.state === "interrupted" ? t("Pertune đã tắt giữa chừng.") : explainWork(run.problem ?? "")}
              </b>
            )}{" "}
            {ways.length > 0 && `${t("Giữ {0} hướng đã xong.", ways.length)} `}
            {run.tokens !== null && t("Lần này tính {0}.", tokens(run))}
          </p>
        </div>
      )}
      <Ways ways={ways} />
      <div className="bar !mt-4">
        <button type="button" className={ways.length > 0 ? "quiet -ml-2.5" : "btn"} disabled={!usable} onClick={() => setAgain(true)}>
          {t("Sửa và gửi lại")}
        </button>
      </div>
      <Sources key={help.query?.text} task={task} help={help} />
    </>
  );
}

/** Takes the focus when what the window shows has changed. */
function Heading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h2 ref={heading} tabIndex={-1} className="outline-none">
      {children}
    </h2>
  );
}

type FormProps = { task: Task; help: TaskHelp; sent: () => void; close: () => void };

/** Exactly what goes, row by row. */
function SendForm({ task, help, sent, close }: FormProps) {
  const { online } = useWork();
  const [subtasks, setSubtasks] = useState(help.with_subtasks);
  const [raw, setRaw] = useState(help.with_raw);
  const [more, setMore] = useState(help.more);
  const cost = useSend({ job: "solve", task_id: task.id, subtasks, raw, more }, sent);
  const below = task.subtasks.filter(({ status }) => status !== "dropped").map(({ title }) => title);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        cost.go();
      }}
    >
      <Heading>{t("Gửi tới Claude")}</Heading>
      <p className="soft">
        {t("Claude Code trên máy bạn sẽ gửi đúng phần dưới đây tới Anthropic. Bỏ chọn phần bạn không muốn gửi.")}
      </p>
      <div className="what">
        <p>
          <b>{t("Việc")}</b>
          <span className="wrap-anywhere">{task.title}</span>
        </p>
        {below.length > 0 && (
          <label>
            <input type="checkbox" checked={subtasks} onChange={(event) => setSubtasks(event.target.checked)} />
            <b>{t("Việc con")}</b>
            <span className="wrap-anywhere">{below.join("; ")}</span>
          </label>
        )}
        {help.raw && (
          <label>
            <input type="checkbox" checked={raw} onChange={(event) => setRaw(event.target.checked)} />
            <b>{t("Lời gốc")}</b>
            <span className="[font-family:var(--font-raw)] wrap-anywhere whitespace-pre-wrap">{task.raw.trim()}</span>
          </label>
        )}
      </div>
      <label className="small soft mt-4 block">
        {t("Nói thêm, nếu cần")}
        <textarea
          className="field mt-1 block text-base text-ink"
          rows={2}
          maxLength={2000}
          placeholder={t("Bạn đã thử gì, đang vướng ở đâu?")}
          value={more}
          onChange={(event) => setMore(event.target.value)}
        />
      </label>
      <Exactly preview={cost.shown} />
      <div className="bar !mt-3">
        <button className="btn go" disabled={!online || !cost.ready}>
          {t("Gửi tới Claude")}
        </button>
        <button type="button" className="quiet" onClick={close}>
          {t("Thôi")}
        </button>
      </div>
      <div className="mt-3">
        <CostLine {...cost} />
      </div>
    </form>
  );
}

/** The task says too little. Answering is a new letter, with everything of the last one. */
function Answers({ task, help, sent, close }: FormProps) {
  const { online } = useWork();
  const { usable } = useAssist();
  const [replies, setReplies] = useState(help.questions.map((question) => ({ question, answer: "" })));
  const wish: Wish = {
    job: "solve",
    task_id: task.id,
    subtasks: help.with_subtasks,
    raw: help.with_raw,
    more: help.more,
    replies,
  };
  const cost = useSend(wish, sent);
  const answered = replies.some(({ answer }) => answer.trim() !== "");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        cost.go();
      }}
    >
      <Heading>{t("Claude cần biết thêm")}</Heading>
      <p className="soft">{t("Việc này còn ngắn quá để gợi ý cho trúng. Trả lời một câu cũng được.")}</p>
      {replies.map(({ question, answer }, at) => (
        <label key={question} className="small soft mt-4 block">
          <span className="wrap-anywhere">{question}</span>
          <input
            className="field mt-1 block text-base text-ink"
            maxLength={2000}
            value={answer}
            onChange={(event) =>
              setReplies(replies.map((one, index) => (index === at ? { question, answer: event.target.value } : one)))
            }
          />
        </label>
      ))}
      <p className="small soft mt-3">{t("Đây là một lần gửi mới, gồm câu trả lời và nội dung lần trước.")}</p>
      <Exactly preview={cost.shown} />
      <div className="bar !mt-3">
        <button className="btn go" disabled={!online || !usable || !answered || !cost.ready}>
          {t("Gửi câu trả lời")}
        </button>
        <button type="button" className="quiet" onClick={close}>
          {t("Để sau")}
        </button>
      </div>
      <div className="mt-3">
        <CostLine {...cost} />
      </div>
    </form>
  );
}

function Ways({ ways }: { ways: Way[] }) {
  const { act, online } = useWork();
  return (
    <ol className="ways">
      {ways.map((way) => (
        <li key={way.id} className={way.state === "taken" ? "took" : ""}>
          <h3 className="font-semibold wrap-anywhere">{way.title}</h3>
          <p className="mt-1 wrap-anywhere">{way.why}</p>
          <p className="first wrap-anywhere">
            <b>{t("Bước đầu tiên")}</b>
            {way.step}
          </p>
          {way.careful && <p className="small soft mt-1.5 wrap-anywhere">{t("Cẩn thận: {0}", way.careful)}</p>}
          <div className="bar !mt-3">
            {way.state === "taken" ? (
              <span className="done">
                <Icon name="tick" size={18} />
                {t("Đã thêm vào việc con")}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  className="btn s"
                  disabled={!online}
                  onClick={() => void act(assist.take([way.id]), () => ({ text: t("Đã thêm vào việc con") }))}
                >
                  {t("Thêm bước này vào việc con")}
                </button>
                <button
                  type="button"
                  className="quiet"
                  aria-label={t("Bỏ “{0}”", way.title)}
                  disabled={!online}
                  onClick={() => void act(assist.drop(way.id), () => ({ text: t("Đã bỏ") }))}
                >
                  {t("Bỏ")}
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Pages about it. Only the words the user sees leave this computer, and no AI reads anything. */
function Sources({ task, help }: { task: Task; help: TaskHelp }) {
  const { online, act } = useWork();
  const { query } = help;
  const [words, setWords] = useState(query?.text ?? "");
  const [state, setState] = useState<{ busy?: boolean; problem?: string; pages?: FoundPage[] }>({});
  const [link, setLink] = useState("");
  const [wrong, setWrong] = useState(false);
  const attached = (page: string) => task.links.some((one) => one.link === page);

  async function search(event: FormEvent) {
    event.preventDefault();
    setState({ busy: true });
    const { data, problem } = await assist.search(words);
    setState(data?.failed ? { problem: "unreachable" } : { problem, pages: data?.pages });
  }
  async function paste(event: FormEvent) {
    event.preventDefault();
    const page = link.trim();
    setWrong(!URL.canParse(page) || !page.startsWith("https://"));
    if (!URL.canParse(page) || !page.startsWith("https://")) return;
    if (await act(work.attach(task.id, { link: page }), () => ({ text: t("Đã gắn vào việc") }))) setLink("");
  }

  return (
    <section className="mt-6 border-t border-rule pt-4" aria-label={t("Tìm nguồn")}>
      <h3 className="font-semibold">{t("Tìm nguồn")}</h3>
      <form onSubmit={(event) => void search(event)}>
        <label className="small soft mt-2 block">
          {t("Câu tìm, bằng tiếng Anh vì phần lớn nguồn là tiếng Anh")}
          <input
            className="field mt-1 block text-base text-ink"
            required
            minLength={2}
            maxLength={120}
            value={words}
            onChange={(event) => setWords(event.target.value)}
          />
        </label>
        <p className="small soft mt-1.5">
          {query && query.removed.length > 0 && `${t("Đã bỏ {0}.", query.removed.map((name) => `“${name}”`).join(", "))} `}
          {t("Xem lại trước khi gửi: bỏ hết tên người, công ty, dự án.")}
        </p>
        <div className="bar !mt-2.5">
          <button className="btn" disabled={!online || state.busy || words.trim().length < 2}>
            {t("Tìm ở arXiv, GitHub và Hacker News")}
          </button>
        </div>
        <p className="small soft mt-2">{t("Chỉ câu này được gửi, tới ba nơi trên. Không gọi AI.")}</p>
      </form>
      <div role="status" className="mt-4">
        {state.busy && (
          <p className="flex items-center gap-2">
            <span className="spin" /> {t("Đang tìm ở ba nơi…")}
          </p>
        )}
        {state.pages?.length === 0 && (
          <p>
            <b>{t("Chưa tìm được nguồn nào.")}</b> {t("Thử câu ngắn hơn hoặc từ chung hơn.")}
          </p>
        )}
        {state.pages && state.pages.length > 0 && (
          <p className="small soft">{t("Tìm được {0} trang, chưa ai đọc. Các hướng ở trên không dựa vào những trang này.", state.pages.length)}</p>
        )}
      </div>
      {state.problem && (
        <p className="bad" role="alert">
          {explainWork(state.problem)}
        </p>
      )}
      <ul className="found">
        {state.pages?.map((page) => (
          <li key={page.link}>
            <span className="min-w-0 wrap-anywhere">
              <a className="linkish" href={page.link} target="_blank" rel="noreferrer">
                {page.title}
              </a>
              <small className="soft block">{placeAndDate(page)}</small>
            </span>
            {attached(page.link) ? (
              <span className="done">
                <Icon name="tick" size={18} />
                {t("Đã gắn")}
              </span>
            ) : (
              <button
                type="button"
                className="quiet"
                aria-label={t("Gắn “{0}” vào việc", page.title)}
                disabled={!online}
                onClick={() => void act(work.attach(task.id, page), () => ({ text: t("Đã gắn vào việc") }))}
              >
                {t("Gắn vào việc")}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form className="mt-4" onSubmit={(event) => void paste(event)}>
        <label className="small soft" htmlFor="own-link">
          {t("Đã có sẵn trang? Dán link vào đây")}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="own-link"
            className="field min-w-0"
            inputMode="url"
            maxLength={2000}
            placeholder="https://"
            value={link}
            onChange={(event) => setLink(event.target.value)}
          />
          <button className="btn" disabled={!online || !link.trim()}>
            {t("Gắn")}
          </button>
        </div>
        {wrong && (
          <p className="bad small mt-1.5" role="alert">
            {t("Link phải bắt đầu bằng https://.")}
          </p>
        )}
      </form>
      {task.links.length > 0 && !state.pages && <p className="small soft mt-3">{t("Đã gắn {0} trang vào việc này.", task.links.length)}</p>}
    </section>
  );
}

const placeAndDate = ({ place, date }: Pick<FoundPage, "place" | "date">): string => {
  const [year, month] = date.split("-");
  return [place, year && month ? `${Number(month)}/${year}` : t("không rõ ngày")].filter(Boolean).join(", ");
};

/** Pages the user attached to this task. */
export function Attached({ task }: { task: Task }) {
  const { act, online } = useWork();
  return (
    <ul className="found">
      {task.links.map((page) => (
        <li key={page.id}>
          <span className="min-w-0 wrap-anywhere">
            <a className="linkish" href={page.link} target="_blank" rel="noreferrer">
              {page.title || page.link}
            </a>
            {page.place && <small className="soft block">{placeAndDate(page)}</small>}
          </span>
          <button
            type="button"
            className="quiet"
            aria-label={t("Gỡ “{0}”", page.title || page.link)}
            disabled={!online}
            onClick={() => void act(work.detach(page.id), () => ({ text: t("Đã gỡ trang") }))}
          >
            {t("Gỡ")}
          </button>
        </li>
      ))}
    </ul>
  );
}
