import { useState } from "react";

import type { Result } from "./api/client";

/** Runs one request at a time and remembers what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function run<T>(request: () => Promise<Result<T>>, done?: (data: T) => void) {
    setBusy(true);
    setProblem(undefined);
    const result = await request();
    setBusy(false);
    if (result.problem === undefined) done?.(result.data);
    else setProblem(result.problem);
  }

  return { busy, problem, run };
}
