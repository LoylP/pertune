import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { fetchStatus, type Status } from "./api/client";
import { MeetingDialog, NewMeeting } from "./calendar/MeetingDialog";
import { TimeDialog } from "./calendar/TimeDialog";
import { WeekPage } from "./calendar/WeekPage";
import { MatchDialog } from "./claude/NewsHelp";
import { AssistProvider } from "./claude/state";
import { Frame } from "./Frame";
import { language, t } from "./language";
import { NewsPage } from "./news/NewsPage";
import { NoSession } from "./NoSession";
import { moved, route } from "./route";
import { Settings } from "./settings/Settings";
import { Button, Title } from "./ui";
import { Capture } from "./work/Capture";
import { NotesPage } from "./work/NotesPage";
import { useWork, WorkProvider } from "./work/state";
import { TaskDialog } from "./work/TaskDialog";
import { TasksPage } from "./work/TasksPage";
import { Toast } from "./work/Toast";
import { TodayPage } from "./work/TodayPage";

const CHECK_EVERY_MS = 5000;
const PAGES = ["#/tasks", "#/week", "#/notes", "#/news", "#/settings"];

export function App() {
  // The last good answer. undefined: still asking. null: there has never been one.
  const [status, setStatus] = useState<Status | null>();
  const [online, setOnline] = useState(false);
  const address = useSyncExternalStore(route.listen, route.get);
  // Every page is drawn again in the new language.
  useSyncExternalStore(language.listen, language.get);

  const check = useCallback(async () => {
    const found = await fetchStatus();
    setOnline(found !== null);
    // A page that was there stays, with everything the user typed into it.
    setStatus((before) => found ?? before ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [check]);

  useEffect(() => {
    const to = moved(address);
    if (to) route.replace(to);
  }, [address]);

  if (status === undefined) return <p className="p-10">{t("Đang kết nối…")}</p>;
  if (status === null) return <Disconnected retry={() => void check()} />;
  return (
    <WorkProvider online={online}>
      <AssistProvider>
        <Pages address={address} version={status.version} />
      </AssistProvider>
    </WorkProvider>
  );
}

function Pages({ address, version }: { address: string; version: string }) {
  const { online, problem, open, setOpen, capture, setCapture, undo } = useWork();
  const page = PAGES.find((start) => address === start || address.startsWith(`${start}/`)) ?? "#/";

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.isComposing || !(event.metaKey || event.ctrlKey) || event.shiftKey) return;
      const key = event.key.toLowerCase();
      const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
      if (key === "k") setCapture({ on: true, note: false });
      else if (key === "z" && !typing) undo();
      else return;
      event.preventDefault();
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [setCapture, undo]);

  const close = () => setOpen(null);
  if (problem === "no-session") {
    return (
      <main className="p-10">
        <NoSession />
      </main>
    );
  }
  return (
    <>
      <Frame page={page}>
        {!online && (
          <div className="offline" role="alert">
            <p>
              <b>{t("Mất kết nối với Pertune trên máy bạn.")}</b>{" "}
              {t("Chữ đang gõ còn nguyên. Pertune tự nối lại khi chương trình chạy.")}
            </p>
          </div>
        )}
        {page === "#/" && <TodayPage />}
        {page === "#/tasks" && <TasksPage />}
        {page === "#/week" && <WeekPage address={address} />}
        {page === "#/notes" && <NotesPage address={address} />}
        {page === "#/news" && <NewsPage address={address} />}
        {page === "#/settings" && <Settings address={address} version={version} />}
      </Frame>
      {!open && !capture.on && <Toast />}
      {open?.kind === "task" && <TaskDialog key={open.id} id={open.id} ways={open.ways} close={close} />}
      {open?.kind === "match" && <MatchDialog key={open.id} id={open.id} close={close} />}
      {open?.kind === "block" && <TimeDialog key={open.id} block={open.id} close={close} />}
      {open?.kind === "place" && <TimeDialog key={open.task} task={open.task} close={close} />}
      {open?.kind === "meeting" && <MeetingDialog key={open.id} id={open.id} day={open.day} close={close} />}
      {open?.kind === "fixed" && <NewMeeting close={close} />}
      {capture.on && <Capture />}
    </>
  );
}

function Disconnected({ retry }: { retry: () => void }) {
  return (
    <main className="p-10">
      <div role="alert">
        <Title>{t("Mất kết nối")}</Title>
      </div>
      <p className="mt-4">
        {t("Trang này không gọi được Pertune trên máy bạn. Mở Terminal ở thư mục pertune, chạy")} <code>make app</code>
        {t(", rồi bấm Thử lại.")}
      </p>
      <div className="mt-6">
        <Button primary onClick={retry}>
          {t("Thử lại")}
        </Button>
      </div>
    </main>
  );
}
