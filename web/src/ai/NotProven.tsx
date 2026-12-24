import type { Grade } from "../api/writing";
import { Button, Problem } from "../ui";
import { t } from "../language";

/** Before a job starts with a model that did badly, or was never tried. */
export function NotProven(props: { grade: Grade | null; busy: boolean; anyway: () => void }) {
  return (
    <div className="mt-2">
      <Problem>
        {props.grade
          ? t("Model này chưa đạt bài chấm, nên có thể viết sai hoặc nghe theo lời dụ trong bài.")
          : t("Model này chưa được chấm. Bạn nên bấm Chấm model trước.")}
      </Problem>
      <div className="mt-2">
        <Button disabled={props.busy} onClick={props.anyway}>{t("Vẫn bật")}</Button>
      </div>
    </div>
  );
}
