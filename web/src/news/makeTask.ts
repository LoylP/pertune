import { work } from "../api/work";
import { t } from "../language";
import { useWork } from "../work/state";

/** Something from the web becomes a task for today, with the way back to where it came from. */
export function useMakeTask() {
  const { view, act, setOpen } = useWork();
  return (title: string, link: string | null, link_title: string) =>
    act(work.add({ title: title.slice(0, 300), link, link_title: link_title.slice(0, 200), day: view?.today }), (done) => ({
      text: t("Đã tạo việc cho hôm nay, kèm link bài"),
      actions: done.task === null ? [] : [{ name: t("Sửa"), run: () => setOpen({ kind: "task", id: done.task ?? 0 }) }],
    }));
}
