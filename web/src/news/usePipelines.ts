import { useCallback, useEffect, useState } from "react";

import type { Result } from "../api/client";
import { news, type Pipeline } from "../api/news";

const WHILE_RUNNING_MS = 1500;
const OTHERWISE_MS = 60_000;

/** What the pipelines are doing, kept up to date while one of them runs. */
export function usePipelines() {
  const [pipelines, setPipelines] = useState<Pipeline[]>();
  const [problem, setProblem] = useState<string>();

  const take = useCallback((result: Result<Pipeline[]>) => {
    setProblem(result.problem);
    if (result.data) setPipelines(result.data);
  }, []);

  const load = useCallback(async () => take(await news.pipelines()), [take]);
  const running = pipelines?.some((pipeline) => pipeline.running) ?? false;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void load();
    const timer = setInterval(() => void load(), running ? WHILE_RUNNING_MS : OTHERWISE_MS);
    return () => clearInterval(timer);
  }, [load, running]);

  const run = useCallback(async (id: Pipeline["id"]) => take(await news.run(id)), [take]);
  const get = (id: Pipeline["id"]) => pipelines?.find((pipeline) => pipeline.id === id);

  return { get, problem, load, take, run };
}

export type PipelinesState = ReturnType<typeof usePipelines>;

/** Changes each time a run ends, so pages know when to load again. */
export const lastEnd = (pipeline: Pipeline | undefined) => {
  const last = pipeline?.runs.find((run) => run.outcome !== "running");
  return last ? last.started_at + (last.seconds ?? 0) : 0;
};
