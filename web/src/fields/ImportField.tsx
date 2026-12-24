import { type ChangeEvent, useState } from "react";

import { type Fields, fields as api } from "../api/fields";
import { t } from "../language";
import { one } from "../Say";
import { Panel, Problem } from "../ui";

type Result = { names?: string; where?: string };

/** Takes the data file of the skill. A file that breaks a rule changes nothing. */
export function ImportField({ done }: { done?: (fields: Fields) => void }) {
  const [result, setResult] = useState<Result>();

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setResult(undefined);
    let content: unknown;
    try {
      content = JSON.parse(await file.text());
    } catch {
      content = null;
    }
    input.value = "";
    if (typeof content !== "object" || content === null || Array.isArray(content)) {
      return setResult({ where: t("đây không phải file JSON của Pertune") });
    }
    const answer = await api.put(content as { [key: string]: unknown });
    if (!answer.data || answer.data.problem) return setResult({ where: answer.data?.where ?? t("cả file") });
    setResult({ names: answer.data.names.map(one).join(", ") });
    const now = await api.list();
    if (now.data) done?.(now.data);
  }

  return (
    <Panel
      id="import"
      title={t("Nhập từ khung chat AI")}
      note={t("Dùng file data.json mà skill Pertune làm trong Claude, ChatGPT hoặc Gemini.")}
    >
      <label className="block text-sm font-semibold">
        {t("Chọn file")}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(event) => void read(event)}
          className="mt-1.5 block w-full text-sm font-normal file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-soft file:px-3.5 file:py-2 file:font-semibold file:text-ink"
        />
      </label>
      {result?.where && <Problem>{t("File chưa dùng được, chỗ sai: {0}. Chưa có gì thay đổi.", result.where)}</Problem>}
      <p role="status" className="mt-3 text-sm">
        {result?.names && t("Đã nhập: {0}. Pertune chưa tự kiểm các số trong đó.", result.names)}
      </p>
    </Panel>
  );
}
