import { useCallback, useEffect, useRef, useState } from "react";

import { work } from "../api/work";

const AFTER_MS = 300;

// One after the other, so that an older text never replaces a newer one.
let last: Promise<unknown> = Promise.resolve();
// Text the backend has not got yet, for example because it stopped.
let kept: string | null = null;

async function save(text: string) {
  const { problem } = await work.saveDraft(text);
  if (problem === undefined && kept === text) kept = null;
}

/** The unfinished text of quick capture. It survives closing the page and starting again. */
export function useDraft() {
  const [text, setText] = useState(kept ?? "");
  const [ready, setReady] = useState(false);
  // Null: nothing new to save.
  const waiting = useRef<string | null>(null);
  const typed = useRef(false);

  const flush = useCallback(() => {
    const next = waiting.current;
    if (next === null) return;
    waiting.current = null;
    last = last.then(() => save(next));
  }, []);

  useEffect(() => {
    let here = true;
    void last
      .then(() => work.draft())
      .then(({ data }) => {
        if (!here) return;
        if (data && !typed.current && kept === null) setText(data.text);
        setReady(true);
      });
    window.addEventListener("pagehide", flush);
    return () => {
      here = false;
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    const timer = setTimeout(flush, AFTER_MS);
    return () => clearTimeout(timer);
  }, [text, flush]);

  const change = useCallback((next: string) => {
    typed.current = true;
    waiting.current = kept = next;
    setText(next);
  }, []);
  return { text, change, ready };
}
