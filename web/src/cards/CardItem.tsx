import { useState } from "react";

import { type Card, cards } from "../api/cards";
import { explain, moment } from "../news/text";
import { Button, Problem, TextButton } from "../ui";
import { useAction } from "../useAction";
import { BriefForm } from "./BriefForm";
import { explainCard, NEEDS, reason } from "./text";

export const CARD_GRID = "grid grid-flow-dense gap-3.5 @xl:grid-cols-2";

type Props = {
  card: Card;
  update: (card: Card) => void;
  /** The best card of the day: a deep color and a large title. */
  lead?: boolean;
  wide?: boolean;
};

/** One card, the same on Today and in the library. Its color tells which need it serves. */
export function CardItem({ card, update, lead = false, wide = false }: Props) {
  const { busy, problem, run } = useAction();
  const [briefing, setBriefing] = useState(false);
  const heading = `card-${card.id}`;

  const row = lead || wide || briefing ? "@xl:col-span-full" : "";

  if (card.skipped) {
    return (
      <li className={`rounded-card border border-dashed border-field p-5 text-sm wrap-anywhere text-muted ${row}`}>
        Đã bỏ qua: {card.title}{" "}
        <TextButton
          disabled={busy}
          onClick={() => void run(() => cards.mark(card.id, "skipped", false), update)}
        >
          Hiện lại
        </TextButton>
        {problem && <Problem>{explain(problem)}</Problem>}
      </li>
    );
  }
  const quiet = lead ? "" : "text-muted";
  return (
    <li className={`wrap-anywhere ${row}`}>
      <article aria-labelledby={heading} className="flex h-full flex-col">
        <div
          data-need={card.need}
          data-lead={lead ? "" : undefined}
          className={`flex grow flex-col rounded-card ${lead ? "bg-need-deep p-5 text-white @xl:p-9" : "bg-need-tint p-5"}`}
        >
          <p className={`text-sm font-bold ${lead ? "" : "text-need"}`}>{NEEDS[card.need].name}</p>
          <h2
            id={heading}
            className={
              lead
                ? "mt-2 text-2xl leading-[1.18] font-extrabold tracking-[-0.03em] @xl:text-4xl"
                : "mt-2 text-xl leading-[1.3] font-bold tracking-[-0.02em]"
            }
          >
            <a
              href={card.link}
              target="_blank"
              rel="noreferrer"
              onClick={() => void cards.mark(card.id, "opened")}
              className="decoration-2 underline-offset-4 hover:underline"
            >
              {card.title}
            </a>
          </h2>
          {card.text && (
            <p className={`mt-2.5 line-clamp-5 ${lead ? "" : "text-[0.9375rem]"}`}>{card.text}</p>
          )}
          <p className="mt-4 text-sm font-semibold">{reason(card)}</p>
          <p className={`text-sm ${quiet}`}>
            {card.sources.join(", ")} · {card.dated ? "" : "thấy lúc "}
            {moment(card.published_at)}
          </p>
          {card.written_by && (
            <details className={`mt-1 text-sm ${quiet}`}>
              <summary className="cursor-pointer">AI viết, có thể sai. Xem chữ gốc</summary>
              <p className="mt-2 font-semibold">{card.original_title}</p>
              {card.original_text && <p>{card.original_text}</p>}
              <p className="mt-1">Model: {card.written_by}</p>
            </details>
          )}
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            <Button primary aria-expanded={briefing} onClick={() => setBriefing(!briefing)}>
              Giao việc
            </Button>
            <Button
              disabled={busy}
              aria-pressed={card.followed}
              onClick={() => void run(() => cards.mark(card.id, "followed", !card.followed), update)}
            >
              {card.followed ? "Đang theo dõi" : "Theo dõi"}
            </Button>
            <Button
              disabled={busy}
              onClick={() => void run(() => cards.mark(card.id, "skipped"), update)}
            >
              Bỏ qua
            </Button>
          </div>
        </div>
        {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
        {briefing && <BriefForm card={card} />}
      </article>
    </li>
  );
}
