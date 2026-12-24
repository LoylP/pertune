// Where the page runs, when that is Pertune on the computer of the user. The page inside an AI
// chat has chat.ts instead; vite.config.ts chooses. Nothing else knows the difference.

import { currentToken, hasLaunchCode, startSession } from "../api/session";

/** Settings, keys and what AI costs only exist in the app. */
export const inChat: boolean = false;

export const origin = window.location.origin;

export function send(request: Request): Promise<Response> {
  // Looked up on each call, so an old tab picks up a new session.
  const token = currentToken();
  if (token) request.headers.set("X-Pertune-Session", token);
  return fetch(request);
}

export const route = {
  get: () => window.location.hash,
  go: (to: string) => {
    window.location.hash = to;
  },
  replace: (to: string) => window.location.replace(to),
  back: () => window.history.back(),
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
