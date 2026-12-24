import { useEffect, useState } from "react";

import type { Result } from "./api/client";

/** Asks once, and again when `again` changes. */
export function useOnce<T>(request: () => Promise<Result<T>>, again: unknown = null) {
  const [data, setData] = useState<T>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    let wanted = true;
    void request().then((result) => {
      if (!wanted) return;
      setProblem(result.problem);
      if (result.data !== undefined) setData(result.data);
    });
    return () => {
      wanted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new function on every render
  }, [again]);
  return { data, setData, problem };
}
