// Where the page runs, when that is a chat with an AI: no backend, and no address of its own.
// It has the same names as app.ts. Everything else in web/ is shared.

import { answers, type Data } from "./answers";

export const inChat: boolean = true;

// Never asked: every request is answered below.
export const origin = "https://pertune.invalid";

const data = JSON.parse(document.getElementById("data")?.textContent ?? "") as Data;
const answer = answers(data);

export async function send(request: Request): Promise<Response> {
  const text = request.method === "GET" ? "" : await request.text();
  const found = answer(request.method, new URL(request.url), text ? JSON.parse(text) : undefined);
  return found === undefined
    ? Response.json({ detail: "app-error" }, { status: 404 })
    : Response.json(found);
}

let at = "#/";
const past: string[] = [];
const told = new Set<() => void>();

function show(to: string) {
  at = to;
  told.forEach((tell) => tell());
}

export const route = {
  get: () => at,
  go(to: string) {
    past.push(at);
    show(to);
  },
  replace: show,
  back: () => show(past.pop() ?? "#/"),
  listen(tell: () => void) {
    told.add(tell);
    return () => void told.delete(tell);
  },
};

export async function start(): Promise<void> {
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    route.go(link.getAttribute("href") ?? "#/");
  });
}
