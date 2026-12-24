import type { NewsItem } from "../api/news";
import { KINDS } from "../cards/text";
import { t } from "../language";
import { one, Say, told } from "../Say";
import { Thumb } from "../ui";
import { sourceName, time } from "./text";

type Props = { items: NewsItem[]; open: (item: NewsItem) => void };

/** News as rows: picture, kind, title, and one line of what it says. They open inside the app. */
export function NewsRows({ items, open }: Props) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.link} data-kind={item.kind} className="border-b border-rule last:border-0">
          <button
            type="button"
            data-link={item.link}
            onClick={() => open(item)}
            className="group grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 py-3.5 text-left wrap-anywhere"
          >
            <Thumb picture={item.picture} name={item.sources[0]?.split(",")[0] ?? ""} />
            <span>
              <span className="text-xs font-semibold text-kind">{t(KINDS[item.kind])}</span>
              <span className="mt-0.5 block leading-snug font-semibold underline-offset-4 group-hover:underline">
                <Say words={told(item, "title")} />
              </span>
              {item.excerpt && <span className="mt-1 line-clamp-2 text-sm">{one(told(item, "text"))}</span>}
              <span className="mt-1 block text-[0.8125rem] text-muted">
                {item.sources.map(sourceName).join(", ")}, {item.dated ? time(item.published_at) : t("nguồn không ghi giờ đăng")}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
