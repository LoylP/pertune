import { useEffect, useState } from "react";

import { type Card, cards, type Today } from "../api/cards";
import { NewsSide } from "../claude/NewsHelp";
import { useAssist } from "../claude/state";
import { reason } from "../cards/text";
import { FieldsPage } from "../fields/Fields";
import { Gear } from "../Frame";
import { t } from "../language";
import { Button, Chip, Link, Problem } from "../ui";
import { useOnce } from "../useOnce";
import { useWork } from "../work/state";
import { useMakeTask } from "./makeTask";
import { Progress } from "./Progress";
import { dayName, explain } from "./text";
import { lastEnd, usePipelines } from "./usePipelines";

/** News that may help with the work, and ready-made ways to use AI. AI reads it only when the user asks. */
export function NewsPage({ address }: { address: string }) {
  const ways = address.split("/")[2] === "ways";
  const [some, setSome] = useState(false);
  return (
    <div className="day newsp">
      <section className="list @container" aria-label={t("Bản tin")}>
        <div className="bar max-[860px]:pr-10">
          <h1 className="mr-auto">{t("Bản tin")}</h1>
          <nav aria-label={t("Loại")} className="flex gap-1">
            <Chip href="#/news" on={!ways}>
              {t("Tin mới")}
            </Chip>
            <Chip href="#/news/ways" on={ways}>
              {t("Cách làm")}
            </Chip>
          </nav>
        </div>
        <Gear />
        {ways ? <FieldsPage address={address} /> : <News tell={setSome} />}
      </section>
      <section className="rail pn" aria-label={t("Ghép với việc")}>
        <NewsSide empty={!ways && !some} />
      </section>
    </div>
  );
}

function News({ tell }: { tell: (some: boolean) => void }) {
  const state = usePipelines();
  const { data, setData, problem } = useOnce(cards.today, lastEnd(state.get("news")));
  const [open, setOpen] = useState<number>();
  const [all, setAll] = useState(false);
  const { say } = useWork();
  const collecting = data?.state === "collecting";
  const some = data !== undefined && data.cards.length > 0;
  useEffect(() => tell(some), [some, tell]);

  useEffect(() => {
    if (!collecting) return;
    const timer = setInterval(() => void cards.today().then((now) => now.data && setData(now.data)), 2000);
    return () => clearInterval(timer);
  }, [collecting, setData]);

  const put = (card: Card) =>
    setData((now: Today | undefined) => now && { ...now, cards: now.cards.map((one) => (one.id === card.id ? card : one)) });

  async function skip(card: Card, on = true) {
    const result = await cards.mark(card.id, "skipped", on);
    if (result.problem !== undefined) return say(explain(result.problem), [], true);
    put(result.data);
    if (on) say(t("Đã bỏ qua tin này"), [{ name: t("Hoàn tác"), run: () => void skip(card, false) }]);
  }

  const skipped = data?.cards.filter((card) => card.skipped) ?? [];
  const shown = data?.cards.filter((card) => all || !card.skipped) ?? [];
  return (
    <>
      <p className="soft mt-1">{t("Tin công khai chọn theo quy tắc cho hôm nay. Không dùng AI.")}</p>
      <Progress id="news" state={state} action={t("Lấy tin ngay")} />
      {problem && <Problem>{explain(problem)}</Problem>}
      {!data && !problem && <p className="soft">{t("Đang tải…")}</p>}
      {collecting && <p>{t("Đang lấy tin từ các nguồn, thường dưới một phút.")}</p>}
      {data?.state === "no-news" && <p>{t("Chưa có tin nào. Bấm Lấy tin ngay để tải lần đầu.")}</p>}
      {data?.state === "nothing" && (
        <p>
          {t("Hôm nay chưa có tin mới từ các nguồn đang bật.")} <Link href="#/settings/news">{t("Xem nguồn tin")}</Link>
        </p>
      )}
      <ul>
        {shown.map((card) => (
          <Item
            key={card.id}
            card={card}
            open={open === card.id}
            toggle={() => {
              if (open !== card.id) void cards.mark(card.id, "opened");
              setOpen(open === card.id ? undefined : card.id);
            }}
            skip={() => void skip(card, !card.skipped)}
          />
        ))}
      </ul>
      {data?.state === "ready" && (
        <p className="soft small mt-6 border-t border-rule pt-4">
          {shown.length === 0 ? t("Bạn đã bỏ qua hết tin hôm nay.") : t("Hết tin hôm nay. Mai có tin mới.")}{" "}
          {skipped.length > 0 && !all && (
            <button type="button" className="linkish" onClick={() => setAll(true)}>
              {t("Hiện {0} tin đã bỏ qua", skipped.length)}
            </button>
          )}
        </p>
      )}
    </>
  );
}

type ItemProps = { card: Card; open: boolean; toggle: () => void; skip: () => void };

function Item({ card, open, toggle, skip }: ItemProps) {
  const [first, ...more] = card.sources;
  const { news } = useAssist();
  // The words of Claude. The original is one press away.
  const translated = news?.titles[card.link];
  return (
    <li className={`nw ${open ? "on" : ""}`}>
      <button type="button" aria-expanded={open} onClick={toggle}>
        <span className="t wrap-anywhere">{translated ?? card.title}</span>
        <span className="small soft">
          {first}
          {more.length > 0 && ` ${t("và {0} nguồn khác", more.length)}`}
          {card.dated && `, ${dayName(card.published_at).toLowerCase()}`}
          {card.skipped && `, ${t("đã bỏ qua")}`}
        </span>
      </button>
      {open && (
        <div className="more-a">
          {translated && (
            <p className="small soft wrap-anywhere">
              {t("Tên gốc: {0}. Tên ở trên do Claude dịch.", card.title)}
            </p>
          )}
          {card.text && <p className="wrap-anywhere">{card.text}</p>}
          <p className="small soft">{reason(card)}</p>
          <div className="bar">
            <ToTask title={t("Đọc và thử: {0}", card.title)} link={card.link} link_title={card.title} />
            <a className="quiet inline-flex items-center" href={card.link} target="_blank" rel="noreferrer">
              {t("Mở bài gốc")}
            </a>
            <button type="button" className="quiet" onClick={skip}>
              {card.skipped ? t("Hiện lại") : t("Bỏ qua")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Makes a task, or opens the one made from this page before. */
export function ToTask({ title, link, link_title }: { title: string; link: string | null; link_title: string }) {
  const { view, setOpen, online } = useWork();
  const make = useMakeTask();
  const made = view?.tasks.find((task) => (link ? task.link === link : task.title === title) && task.status !== "dropped");
  if (made) {
    return (
      <button type="button" className="quiet pick1" aria-pressed onClick={() => setOpen({ kind: "task", id: made.id })}>
        {t("Đã thành việc")}
      </button>
    );
  }
  return (
    <Button primary disabled={!online || !view} onClick={() => void make(title, link, link_title)}>
      {t("Thành việc")}
    </Button>
  );
}
