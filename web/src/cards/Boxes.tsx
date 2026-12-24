import { useState } from "react";

import type { Card } from "../api/cards";
import { shown, t } from "../language";
import { one, pick, Say, told } from "../Say";
import { KINDS, reason } from "./text";

type Props = {
  cards: Card[];
  /** The page the boxes are on, such as "#/library". */
  page: string;
  large?: boolean;
  /** Runs before the address changes to that of the news. */
  onOpen: () => void;
};

/** News as boxes. Each is a link inside the app, so a new tab and the back button work. */
export function Boxes({ cards, page, large = false, onOpen }: Props) {
  const grid = large
    ? "gap-3.5 @xl:grid-cols-6 @[66rem]:grid-cols-5"
    : "grid-cols-2 gap-2.5 @xl:grid-cols-5 @[66rem]:grid-cols-10";
  return (
    <ul className={`grid ${grid}`}>
      {cards.map((card, index) => (
        <li
          key={card.id}
          className={
            large
              ? // Between a phone and a wide screen: three, and two wider ones below.
                `@container min-w-0 ${index < 3 ? "@xl:col-span-2" : "@xl:col-span-3"} @[66rem]:col-span-1`
              : "@container min-w-0"
          }
        >
          <Box card={card} page={page} large={large} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

type BoxProps = Omit<Props, "cards" | "large"> & { card: Card; large: boolean };

function Box({ card, page, large, onOpen }: BoxProps) {
  const [broken, setBroken] = useState(false);
  const picture = broken ? null : card.picture;
  return (
    <a
      id={`card-${card.id}`}
      href={`${page}?card=${card.id}`}
      data-kind={card.kind}
      onClick={onOpen}
      className={`relative flex h-full flex-col overflow-hidden wrap-anywhere transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20 focus-visible:outline-3 focus-visible:outline-ink motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${large ? "rounded-card bg-kind-deep text-white" : "rounded-xl bg-paper"}`}
    >
      {picture ? (
        <img
          src={picture}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className={`${large ? "h-36 @xs:h-44" : "h-18"} ${dim(card)} w-full shrink-0 bg-rule object-cover`}
        />
      ) : (
        <Tile card={card} large={large} />
      )}
      {large ? <Large card={card} hook={picture !== null} /> : <Small card={card} />}
      <Badge card={card} />
    </a>
  );
}

const dim = (card: Card) => (card.opened || card.skipped ? "brightness-60 saturate-50" : "");
const HOOK = "leading-[1.12] font-extrabold tracking-[-0.04em]";

/** In place of a picture: the thing to remember, or who wrote it. */
function Tile({ card, large }: { card: Card; large: boolean }) {
  const size = large
    ? "h-36 @xs:h-44 border-b border-white/25 px-4 text-[clamp(1.75rem,16cqi,2.75rem)]"
    : `h-18 px-2 ${card.hook ? "text-[clamp(0.875rem,15cqi,1.25rem)]" : "text-xs"}`;
  return (
    <span
      aria-hidden={!large || !card.hook}
      className={`grid w-full shrink-0 place-items-center overflow-hidden bg-kind-deep text-center text-white ${HOOK} ${size} ${dim(card)}`}
    >
      {card.hook || card.sources[0]?.split(",")[0]}
    </span>
  );
}

function Large({ card, hook }: { card: Card; hook: boolean }) {
  return (
    <span className="flex grow flex-col p-4 pt-3.5">
      <span className="text-[0.8125rem] font-semibold">{t(KINDS[card.kind])}</span>
      {hook && card.hook && (
        <span className={`mt-0.5 text-[clamp(1.375rem,12cqi,2.125rem)] ${HOOK}`}>
          {card.hook}
        </span>
      )}
      <h3 className="mt-1.5 text-[1.1875rem] leading-[1.25] font-extrabold tracking-[-0.015em]">
        <Say words={told(card, "title")} clamp="line-clamp-5" />
      </h3>
      <span className="mt-1.5 mb-3.5 line-clamp-4 text-sm text-white/87">{one(told(card, "text"))}</span>
      <span className="mt-auto border-t border-white/25 pt-2.5 text-xs text-white/87">{reason(card)}</span>
    </span>
  );
}

function Small({ card }: { card: Card }) {
  // Two titles fill the box; with one there is room for a few words more.
  const two = pick(told(card, "title")).length > 1;
  const same = card.language === null || shown()[0] === card.language;
  return (
    <span className="flex grow flex-col px-2 pt-2 pb-3 @[7rem]:px-2.5">
      <span className="text-[0.6875rem] font-semibold text-kind">{t(KINDS[card.kind])}</span>
      <h3 className="mt-0.5 text-[clamp(0.75rem,11.5cqi,0.875rem)] leading-[1.3] font-semibold text-pretty">
        <Say words={told(card, "title")} clamp={two ? "line-clamp-4" : "line-clamp-5"} />
      </h3>
      {!two && (
        <span className="mt-1 line-clamp-3 text-xs leading-[1.35] text-muted">
          {(same && card.short) || one(told(card, "text"))}
        </span>
      )}
    </span>
  );
}

function Badge({ card }: { card: Card }) {
  const text = card.skipped
    ? t("Đã bỏ qua")
    : card.followed
      ? t("Đang theo dõi")
      : card.opened && t("Đã xem");
  if (!text) return null;
  return (
    <span className="absolute top-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[0.6875rem] font-medium text-white">
      {text}
    </span>
  );
}
