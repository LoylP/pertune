import { useEffect, useState } from "react";

import { claude, type ClaudeAccess } from "./api/claude";
import { explain } from "./news/text";
import { Button, Check, Link, Problem, Section } from "./ui";
import { useAction } from "./useAction";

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
    <Section id="claude" title="Claude">
      <p className="mt-2">
        Hỏi Claude về tin AI và model mạnh, Claude tự tra trong Pertune trên máy này.
      </p>
      {access && (
        <div className="mt-3">
          <Check
            label="Cho Claude hỏi Pertune"
            checked={access.enabled}
            disabled={busy}
            onChange={(event) => {
              const enabled = event.target.checked;
              void run(() => claude.change(enabled), setAccess);
            }}
          />
        </div>
      )}
      {failed && <Problem>{explain(failed)}</Problem>}
      {access && <WhatClaudeSees access={access} />}
      {access?.enabled && <Connect access={access} />}
    </Section>
  );
}

function WhatClaudeSees({ access }: { access: ClaudeAccess }) {
  const kept = access.kept_back;
  return (
    <dl className="mt-4 text-base">
      <dt className="font-medium">Claude thấy</dt>
      <dd>
        Tin từ các nguồn có sẵn và bảng model.
        {access.enabled &&
          (access.news + access.boards > 0
            ? ` Hiện có ${access.news} tin và ${access.boards} bảng.`
            : " Hiện chưa có gì, hãy bấm Lấy tin ngay ở trang Tin mới.")}
      </dd>
      <dt className="mt-3 font-medium">Claude không thấy</dt>
      <dd>
        Nguồn bạn tự thêm, từ khoá bạn đặt và tin lấy theo từ khoá đó, API key, mức dùng AI và mọi
        cài đặt khác.
        {kept.length > 0 && ` Đang giữ lại tin riêng của ${kept.length} nguồn: ${kept.join("; ")}.`}
      </dd>
      <dd className="mt-3 text-muted">
        Những gì Claude tra được sẽ gửi tới Anthropic cùng câu hỏi của bạn.
      </dd>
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
      <h3 className="mt-6 font-semibold">Kết nối Claude Code</h3>
      <p className="mt-1">Chạy lệnh này một lần trong Terminal, rồi mở phiên Claude Code mới.</p>
      <pre
        aria-label="Lệnh kết nối"
        tabIndex={0}
        className="mt-2 rounded border border-rule p-3 text-base wrap-anywhere whitespace-pre-wrap"
      >
        {access.connect}
      </pre>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => void copy()}>Sao chép lệnh</Button>
        <span role="status" className="text-base">
          {copied === "yes" && "Đã sao chép."}
          {copied === "failed" && "Trình duyệt không cho sao chép. Hãy bôi đen lệnh rồi chép."}
        </span>
      </div>
      <p className="mt-3 text-base">
        Thử hỏi: “Tuần này có gì mới về agent?”. Tin chỉ mới khi Pertune đã chạy, xem ở{" "}
        <Link href="#/settings/pipelines">Pipeline</Link>.
      </p>
      <p className="mt-3 text-base text-muted">
        Muốn gỡ khỏi Claude: <code className="wrap-anywhere">{access.disconnect}</code>
      </p>
    </>
  );
}
