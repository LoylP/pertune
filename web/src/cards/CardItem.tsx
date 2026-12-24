import { useState } from "react";

import { type Card, cards } from "../api/cards";
import { explain, moment } from "../news/text";
import { Button, Problem } from "../ui";
import { useAction } from "../useAction";
import { BriefForm } from "./BriefForm";
import { explainCard, NEEDS, reason } from "./text";

/** One card, the same on Today and in the library. */
export function CardItem({ card, update }: { card: Card; update: (card: Card) => void }) {
  const { busy, problem, run } = useAction();
  const [briefing, setBriefing] = useState(false);
  const heading = `card-${card.id}`;

  if (card.skipped) {
    return (
      <li className="border-b border-rule py-4">
        <p className="text-base text-muted wrap-anywhere">
          Đã bỏ qua: {card.title}{" "}
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => cards.mark(card.id, "skipped", false), update)}
            className="cursor-pointer underline underline-offset-4"
          >
            Hiện lại
          </button>
        </p>
        {problem && <Problem>{explain(problem)}</Problem>}
      </li>
    );
  }
  return (
    <li className="border-b border-rule py-6 wrap-anywhere">
      <article aria-labelledby={heading}>
        <p className="text-base text-muted">{NEEDS[card.need].name}</p>
        <h2 id={heading} className="mt-1 text-xl leading-snug font-semibold">
          <a
            href={card.link}
            target="_blank"
            rel="noreferrer"
            onClick={() => void cards.mark(card.id, "opened")}
            className="underline-offset-4 hover:underline"
          >
            {card.title}
          </a>
        </h2>
        {card.text && <p className="mt-2 line-clamp-5">{card.text}</p>}
        <p className="mt-3 text-base">{reason(card)}</p>
        <p className="mt-1 text-base text-muted">
          {card.sources.join(", ")} · {card.dated ? "" : "thấy lúc "}
          {moment(card.published_at)}
        </p>
        {card.written_by && (
          <details className="mt-1 text-base text-muted">
            <summary className="cursor-pointer">AI viết, có thể sai. Xem chữ gốc</summary>
            <p className="mt-2 font-semibold">{card.original_title}</p>
            {card.original_text && <p>{card.original_text}</p>}
            <p className="mt-1">Model: {card.written_by}</p>
          </details>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            disabled={busy}
            onClick={() => void run(() => cards.mark(card.id, "skipped"), update)}
          >
            Bỏ qua
          </Button>
          <Button
            disabled={busy}
            aria-pressed={card.followed}
            onClick={() => void run(() => cards.mark(card.id, "followed", !card.followed), update)}
          >
            {card.followed ? "Đang theo dõi" : "Theo dõi"}
          </Button>
          <Button aria-expanded={briefing} onClick={() => setBriefing(!briefing)}>
            Giao việc
          </Button>
        </div>
        {problem && <Problem>{explainCard(problem) ?? explain(problem)}</Problem>}
        {briefing && <BriefForm card={card} />}
      </article>
    </li>
  );
}
