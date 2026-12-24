import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { Usage } from "./ai/Usage";
import { fetchStatus, type Status } from "./api/client";
import { Settings } from "./Settings";

const CHECK_EVERY_MS = 5000;

function useAddress(): string {
  return useSyncExternalStore(
    (changed) => {
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => window.location.hash,
  );
}

export function App() {
  // undefined: still asking. null: no answer.
  const [status, setStatus] = useState<Status | null>();
  const address = useAddress();
  const page = address.startsWith("#/settings")
    ? "#/settings"
    : address === "#/usage"
      ? address
      : "#/";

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
    <div className="mx-auto max-w-column px-6 py-16 text-lg leading-relaxed">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3 border-b border-rule pb-4">
        <p className="text-4xl font-semibold tracking-tight">Pertune</p>
        <nav className="flex gap-6">
          <NavLink href="#/" current={page === "#/"}>
            Trang đầu
          </NavLink>
          <NavLink href="#/usage" current={page === "#/usage"}>
            Mức dùng AI
          </NavLink>
          <NavLink href="#/settings" current={page === "#/settings"}>
            Settings
          </NavLink>
        </nav>
      </header>
      <main className="mt-8">
        {status === undefined && <p>Đang kết nối…</p>}
        {status === null && <Disconnected retry={() => void check()} />}
        {status && page === "#/" && <Home version={status.version} />}
        {status && page === "#/usage" && <Usage />}
        {status && page === "#/settings" && <Settings address={address} />}
      </main>
    </div>
  );
}

function NavLink(props: { href: string; current: boolean; children: string }) {
  return (
    <a
      href={props.href}
      aria-current={props.current ? "page" : undefined}
      className="underline-offset-4 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline"
    >
      {props.children}
    </a>
  );
}

function Home({ version }: { version: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Đang chạy</h1>
      <p className="text-muted">Phiên bản {version}</p>
      <p className="mt-4">
        Hiện mới có trang <a href="#/settings" className="underline underline-offset-4">Settings</a>,
        nơi bạn kết nối và thử AI. Pertune chưa thu thập tin và chưa có thẻ.
      </p>
    </>
  );
}

function Disconnected({ retry }: { retry: () => void }) {
  return (
    <>
      <h1 role="alert" className="text-2xl font-semibold text-alert">
        Mất kết nối
      </h1>
      <p className="mt-4">
        Trang này không gọi được Pertune trên máy bạn. Mở Terminal ở thư mục
        pertune, chạy <code>make app</code>, rồi bấm Thử lại.
      </p>
      <button
        type="button"
        onClick={retry}
        className="mt-6 cursor-pointer rounded border border-ink px-4 py-2 font-medium"
      >
        Thử lại
      </button>
    </>
  );
}
