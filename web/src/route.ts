import { hasLaunchCode, startSession } from "./api/session";

/** The address inside the page, such as "#/notes/3". */
export const route = {
  get: () => window.location.hash,
  go: (to: string) => {
    window.location.hash = to;
  },
  replace: (to: string) => window.location.replace(to),
  listen: (tell: () => void) => {
    window.addEventListener("hashchange", tell);
    return () => window.removeEventListener("hashchange", tell);
  },
};

export async function start(): Promise<void> {
  // Pasting a launch link into an open tab changes the address without a reload.
  window.addEventListener("hashchange", () => {
    if (hasLaunchCode()) void startSession().then(() => window.location.reload());
  });
  await startSession();
}

/** Pages of earlier versions, and where to find the same things now. */
const MOVED: [string, string][] = [
  ["#/welcome", "#/"],
  ["#/library", "#/settings/old"],
  ["#/fields", "#/news/ways"],
  ["#/models", "#/settings/models"],
  ["#/usage", "#/settings/usage"],
  ["#/settings/chat", "#/settings/ai"],
  ["#/settings/profile", "#/settings/news"],
  ["#/settings/sources", "#/settings/news/sources"],
  ["#/settings/pipelines", "#/settings/news/pipelines"],
];

/** Null when the address is not one of them. */
export function moved(address: string): string | null {
  const found = MOVED.find(([old]) => address === old || address.startsWith(`${old}/`));
  return found ? found[1] + address.slice(found[0].length) : null;
}
