import { useCallback, useEffect, useState } from "react";

import { fetchStatus, type Status } from "./api/client";

const CHECK_EVERY_MS = 5000;

export function App() {
  // undefined: still asking. null: no answer.
  const [status, setStatus] = useState<Status | null>();

  const check = useCallback(async () => {
    setStatus(await fetchStatus());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [check]);

  return (
    <main className="mx-auto max-w-column px-6 py-16 text-lg leading-relaxed">
      <h1 className="border-b border-rule pb-4 text-4xl font-semibold tracking-tight">
        Pertune
      </h1>
      <div role="status" className="mt-8">
        {status === undefined && <p>Đang kết nối…</p>}
        {status === null && <p className="font-semibold text-alert">Mất kết nối</p>}
        {status && (
          <p>
            <span className="font-semibold">Đang chạy</span>
            <span className="text-muted"> · phiên bản {status.version}</span>
          </p>
        )}
      </div>
      {status === null ? (
        <>
          <p className="mt-4">
            Trang này không gọi được Pertune trên máy bạn. Mở Terminal ở thư mục
            pertune, chạy <code>make app</code>, rồi bấm Thử lại.
          </p>
          <button
            type="button"
            onClick={() => void check()}
            className="mt-6 cursor-pointer rounded border border-ink px-4 py-2 font-medium"
          >
            Thử lại
          </button>
        </>
      ) : (
        <p className="mt-4">
          Đây mới là bộ khung, chưa có tính năng nào. Pertune chưa thu thập tin,
          chưa dùng AI và chưa lưu dữ liệu nào của bạn.
        </p>
      )}
    </main>
  );
}
