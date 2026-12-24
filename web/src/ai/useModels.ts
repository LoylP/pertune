import { useCallback, useEffect, useRef, useState } from "react";

import { ai, type Models } from "../api/ai";

/** The models of every provider. Old lists show at once and are renewed one by one. */
export function useModels() {
  const [models, setModels] = useState<Models>();
  const [connecting, setConnecting] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string>();
  // Answers may arrive out of order; an older one must not replace a newer one.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    const result = await ai.models();
    if (mine !== latest.current) return;
    setProblem(result.problem);
    if (result.data) setModels(result.data);
    return result.data;
  }, []);

  const connect = useCallback(
    async (id: string) => {
      setConnecting((current) => new Set(current).add(id));
      await ai.connect(id);
      await load();
      setConnecting((current) => new Set([...current].filter((other) => other !== id)));
    },
    [load],
  );

  const renew = useCallback(async () => {
    const current = await load();
    // One slow or broken provider never holds back the others.
    for (const provider of current?.providers ?? []) {
      if (provider.stale) void connect(provider.provider_id);
    }
    // Without the price list, prices stay as they were.
    if (current?.prices_stale) void ai.refreshPrices().then(load);
  }, [connect, load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void renew();
  }, [renew]);

  return { models, connecting, problem, load, connect };
}

export type ModelsState = ReturnType<typeof useModels>;
