import { useEffect, useRef } from "react";

import { route } from "#host";

import type { Card } from "../api/cards";

/** The news that is open is part of the address, so the back button closes it. */
export function useOpenCard(address: string, page: string, cards: Card[]) {
  const id = Number(new URLSearchParams(address.split("?")[1]).get("card"));
  const at = cards.findIndex((card) => card.id === id);
  const card = cards[at];
  const cameFromHere = useRef(false);
  const last = useRef<number>(undefined);

  useEffect(() => {
    // Closed: go on from the box of the news that was read last.
    if (!card && last.current) document.getElementById(`card-${last.current}`)?.focus();
    last.current = card?.id;
  }, [card]);

  const go = (to: Card | undefined) => {
    if (to) route.replace(`${page}?card=${to.id}`);
  };
  return {
    card,
    onOpen: () => {
      cameFromHere.current = true;
    },
    close: () => {
      if (cameFromHere.current) route.back();
      else route.replace(page);
      cameFromHere.current = false;
    },
    previous: at > 0 ? () => go(cards[at - 1]) : undefined,
    next: at >= 0 && at < cards.length - 1 ? () => go(cards[at + 1]) : undefined,
  };
}

export type OpenCard = ReturnType<typeof useOpenCard>;
