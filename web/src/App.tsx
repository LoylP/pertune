import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { Library } from "./cards/Library";
import { Today } from "./cards/Today";
import { Welcome } from "./cards/Welcome";
import { Usage } from "./ai/Usage";
import { fetchStatus, type Status } from "./api/client";
import { News } from "./news/News";
import { Rankings } from "./news/Rankings";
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
  const page =
    ["#/welcome", "#/library", "#/news", "#/models", "#/usage", "#/settings"].find((known) => address.startsWith(known)) ??
    "#/";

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
        <nav aria-label="Các trang" className="flex flex-wrap gap-x-6 gap-y-1 text-base">
          <NavLink href="#/" current={page === "#/"}>
            Hôm nay
          </NavLink>
          <NavLink href="#/library" current={page === "#/library"}>
            Kho
          </NavLink>
          <NavLink href="#/news" current={page === "#/news"}>
            Tin mới
          </NavLink>
          <NavLink href="#/models" current={page === "#/models"}>
            Model mạnh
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
        {status && page === "#/" && <Today />}
        {status && page === "#/welcome" && <Welcome />}
        {status && page === "#/library" && <Library />}
        {status && page === "#/news" && <News />}
        {status && page === "#/models" && <Rankings address={address} />}
        {status && page === "#/usage" && <Usage />}
        {status && page === "#/settings" && <Settings address={address} version={status.version} />}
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
