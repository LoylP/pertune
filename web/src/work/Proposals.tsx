import { work } from "../api/work";
import { t } from "../language";
import { proposals, proposedTasks, useWork } from "./state";

/** Take or leave every proposed time at once. */
export function ProposalButtons() {
  const { view, act, online } = useWork();
  if (!view) return null;
  const blocks = proposals(view).map(({ id }) => id);
  const count = proposedTasks(view);
  return (
    <>
      <button
        type="button"
        className="quiet"
        disabled={!online}
        onClick={() => void act(work.drop(blocks), () => ({ text: t("Đã bỏ giờ đề xuất. Việc vẫn còn.") }))}
      >
        {t("Bỏ")}
      </button>
      <button
        type="button"
        className="btn go"
        disabled={!online}
        onClick={() => void act(work.accept(blocks), () => ({ text: t("Đã nhận {0} giờ", count) }))}
      >
        {count > 1 ? t("Nhận cả {0} giờ", count) : t("Nhận giờ này")}
      </button>
    </>
  );
}
