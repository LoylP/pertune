import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { inChat, route } from "#host";
import { Usage } from "./ai/Usage";
import { fetchStatus, type Status } from "./api/client";
import { Library } from "./cards/Library";
import { Today } from "./cards/Today";
import { Welcome } from "./cards/Welcome";
import { FieldsPage } from "./fields/Fields";
import { Frame } from "./Frame";
import { languages, t } from "./language";
import { News } from "./news/News";
import { Rankings } from "./news/Rankings";
import { Settings } from "./settings/Settings";
import { Button, Title } from "./ui";

const CHECK_EVERY_MS = 5000;
const PAGES = ["#/library", "#/news", "#/models", "#/fields"];
const ONLY_IN_APP = ["#/welcome", "#/usage", "#/settings"];

export function App() {
  // undefined: still asking. null: no answer.
  const [status, setStatus] = useState<Status | null>();
  const address = useSyncExternalStore(route.listen, route.get);
  // Every page is drawn again in the new language.
  useSyncExternalStore(languages.listen, languages.get);
  const known = inChat ? PAGES : [...PAGES, ...ONLY_IN_APP];
  const page = known.find((start) => address.startsWith(start)) ?? "#/";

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
      {status === undefined && <p>{t("Đang kết nối…")}</p>}
      {status === null && <Disconnected retry={() => void check()} />}
      {status && page === "#/" && <Today address={address} />}
      {status && page === "#/welcome" && <Welcome />}
      {status && page === "#/fields" && <FieldsPage address={address} />}
      {status && page === "#/library" && <Library address={address} />}
      {status && page === "#/news" && <News address={address} />}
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
        <Title>{t("Mất kết nối")}</Title>
      </div>
      <p className="mt-4">{t("Trang này không gọi được Pertune trên máy bạn. Mở Terminal ở thư mục pertune, chạy")}{" "}<code>make app</code>{t(", rồi bấm Thử lại.")}</p>
      <div className="mt-6">
        <Button primary onClick={retry}>{t("Thử lại")}</Button>
      </div>
    </>
  );
}
