import type { ReactNode } from "react";

import { cards, type OldCard } from "../api/cards";
import { fields } from "../api/fields";
import { one, t } from "../language";
import { ToTask } from "../news/NewsPage";
import { dateOnly, explain } from "../news/text";
import { Link, Panel, Problem } from "../ui";
import { useAction } from "../useAction";
import { useOnce } from "../useOnce";

/** What earlier versions kept. Nothing new is added here. */
export function OldSection() {
  const { data, setData, problem } = useOnce(cards.old);
  const { data: known, setData: setKnown } = useOnce(fields.list);
  const { problem: failed, run } = useAction();
  const saved = known?.saved ?? [];
  const nothing = data && saved.length + data.followed.length + data.briefed.length + data.seen.length === 0;
  const trouble = problem ?? failed;

  return (
    <>
      <p className="soft mb-6">{t("Tin và bài toán bạn giữ ở bản trước. Biến thành việc nếu còn cần.")}</p>
      {trouble && <Problem>{explain(trouble)}</Problem>}
      {nothing && <p>{t("Không có gì từ bản trước.")}</p>}
      {data && (
        <>
          <Cards id="followed" title={t("Đang theo dõi")} cards={data.followed}>
            {(card) => (
              <button
                type="button"
                className="quiet"
                onClick={() =>
                  void run(
                    () => cards.mark(card.id, "followed", false),
                    () => setData({ ...data, followed: data.followed.filter(({ id }) => id !== card.id) }),
                  )
                }
              >
                {t("Thôi theo dõi")}
              </button>
            )}
          </Cards>
          <Cards id="briefed" title={t("Đã giao việc")} cards={data.briefed} />
        </>
      )}
      {saved.length > 0 && (
        <Panel id="saved" title={t("Bài toán đã lưu")}>
          <ul>
            {saved.map(({ field_id, field_name, problem: solved, current }) => (
              <li key={`${field_id} ${solved.id}`} className="border-b border-rule py-3 first:pt-0">
                {current ? (
                  <Link href={`#/news/ways/${field_id}/${solved.id}`}>{one(solved.title)}</Link>
                ) : (
                  <span className="font-semibold">{one(solved.title)}</span>
                )}
                <span className="small soft block">{one(field_name)}</span>
                <p className="small">{one(solved.advice)}</p>
                <div className="bar mt-2">
                  <ToTask title={t("Thử: {0}", one(solved.title))} link={null} link_title="" />
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => void run(() => fields.save(field_id, solved.id, false), setKnown)}
                  >
                    {t("Bỏ khỏi danh sách")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {data && <Cards id="seen" title={t("Đã mở")} cards={data.seen} />}
    </>
  );
}

type CardsProps = { id: string; title: string; cards: OldCard[]; children?: (card: OldCard) => ReactNode };

function Cards({ id, title, cards: some, children }: CardsProps) {
  if (some.length === 0) return null;
  return (
    <Panel id={id} title={title}>
      <ul>
        {some.map((card) => (
          <li key={card.id} className="flow-root border-b border-rule py-3 wrap-anywhere first:pt-0">
            {card.picture && <img src={card.picture} alt="" loading="lazy" className="float-right ml-4 size-16 rounded-lg object-cover" />}
            <a className="font-semibold hover:underline" href={card.link} target="_blank" rel="noreferrer">
              {card.title}
            </a>
            <span className="small soft block">
              {card.sources.join(", ")}, {dateOnly(card.published_at)}
              {card.written_by && `, ${t("AI viết lại bằng {0}, có thể sai", card.written_by)}`}
            </span>
            <div className="bar mt-2">
              <ToTask title={t("Đọc và thử: {0}", card.title)} link={card.link} link_title={card.title} />
              {children?.(card)}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
