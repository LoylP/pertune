import { useEffect, useState } from "react";

import { claude, type ClaudeAccess } from "../api/claude";
import { explain } from "../news/text";
import { Button, Link, Panel, Problem, Switch } from "../ui";
import { useAction } from "../useAction";
import { t } from "../language";

/** Lets Claude ask Pertune, and says exactly what it gets to see. */
export function ClaudeSection() {
  const { busy, problem, run } = useAction();
  const [access, setAccess] = useState<ClaudeAccess>();
  const [loadProblem, setLoadProblem] = useState<string>();

  useEffect(() => {
    void claude.get().then((result) => {
      setLoadProblem(result.problem);
      if (result.data) setAccess(result.data);
    });
  }, []);

  const failed = problem ?? loadProblem;
  return (
    <Panel
      id="claude"
      title={t("Claude")}
      note={t("Hỏi Claude về tin AI và model mạnh, Claude tự tra trong Pertune trên máy này.")}
    >
      {access && (
          <Switch
            label={t("Cho Claude hỏi Pertune")}
            checked={access.enabled}
            disabled={busy}
            onChange={(event) => {
              const enabled = event.target.checked;
              void run(() => claude.change(enabled), setAccess);
            }}
          />
      )}
      {failed && <Problem>{explain(failed)}</Problem>}
      {access && <WhatClaudeSees access={access} />}
      {access?.enabled && <Connect access={access} />}
    </Panel>
  );
}

function WhatClaudeSees({ access }: { access: ClaudeAccess }) {
  const kept = access.kept_back;
  return (
    <dl className="mt-5 text-[0.9375rem]">
      <dt className="font-bold">{t("Claude thấy")}</dt>
      <dd>{t("Tin từ các nguồn có sẵn và bảng model.")}{access.enabled &&
          t(" Hiện có {0} tin và {1} bảng.{2}", access.news, access.boards, access.news === 0 ? t(" Hãy bấm Lấy tin ngay ở trang Tin mới, rồi quay lại đây.") : "")}
      </dd>
      <dt className="mt-3 font-bold">{t("Claude không thấy")}</dt>
      <dd>{t("Nguồn bạn tự thêm, từ khoá bạn đặt và tin lấy theo từ khoá đó, API key, mức dùng AI và mọi cài đặt khác.")}{kept.length > 0 && t(" Đang giữ lại tin riêng của {0} nguồn: {1}.", kept.length, kept.join("; "))}
      </dd>
      <dd className="mt-3 text-sm text-muted">{t("Những gì Claude tra được sẽ gửi tới Anthropic cùng câu hỏi của bạn.")}</dd>
    </dl>
  );
}

function Connect({ access }: { access: ClaudeAccess }) {
  const [copied, setCopied] = useState<"yes" | "failed">();

  async function copy() {
    try {
      await navigator.clipboard.writeText(access.connect);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <>
      <h3 className="mt-7 text-lg font-bold">{t("Kết nối Claude Code")}</h3>
      <p className="mt-1">{t("Chạy lệnh này một lần trong Terminal, rồi mở phiên Claude Code mới.")}</p>
      <pre
        aria-label={t("Lệnh kết nối")}
        tabIndex={0}
        className="mt-2 rounded-lg bg-soft p-3 font-mono text-sm wrap-anywhere whitespace-pre-wrap"
      >
        {access.connect}
      </pre>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button primary onClick={() => void copy()}>{t("Sao chép lệnh")}</Button>
        <span role="status" className="text-sm">
          {copied === "yes" && t("Đã sao chép.")}
          {copied === "failed" && t("Trình duyệt không cho sao chép. Hãy bôi đen lệnh rồi chép.")}
        </span>
      </div>
      <p className="mt-3 text-base">{t("Thử hỏi: “Tuần này có gì mới về agent?”. Tin chỉ mới khi Pertune đã chạy, xem ở")}{" "}<Link href="#/settings/pipelines">{t("Pipeline")}</Link>.
      </p>
      <p className="mt-3 text-sm text-muted">{t("Muốn gỡ khỏi Claude:")}{" "}<code className="wrap-anywhere">{access.disconnect}</code>
      </p>
    </>
  );
}
