import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { Library } from "./cards/Library";
import { Today } from "./cards/Today";
import { Welcome } from "./cards/Welcome";
import { Usage } from "./ai/Usage";
import { fetchStatus, type Status } from "./api/client";
import { Frame } from "./Frame";
import { News } from "./news/News";
import { Rankings } from "./news/Rankings";
import { Settings } from "./Settings";
import { Button, Title } from "./ui";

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
    <Frame page={page} wide={page === "#/" || page === "#/library"}>
      {status === undefined && <p>Đang kết nối…</p>}
      {status === null && <Disconnected retry={() => void check()} />}
      {status && page === "#/" && <Today address={address} />}
      {status && page === "#/welcome" && <Welcome />}
      {status && page === "#/library" && <Library address={address} />}
      {status && page === "#/news" && <News />}
      {status && page === "#/models" && <Rankings address={address} />}
      {status && page === "#/usage" && <Usage />}
      {status && page === "#/settings" && <Settings address={address} version={status.version} />}
    </Frame>
  );
}

function Disconnected({ retry }: { retry: () => void }) {
  return (
    <>
      <div role="alert">
        <Title>Mất kết nối</Title>
      </div>
      <p className="mt-4">
        Trang này không gọi được Pertune trên máy bạn. Mở Terminal ở thư mục pertune, chạy{" "}
        <code>make app</code>, rồi bấm Thử lại.
      </p>
      <div className="mt-6">
        <Button primary onClick={retry}>
          Thử lại
        </Button>
      </div>
    </>
  );
}
