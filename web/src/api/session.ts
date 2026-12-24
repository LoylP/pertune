const TOKEN = "pertune-session";
const CODE = "#code=";

export function currentToken(): string | null {
  return localStorage.getItem(TOKEN);
}

export function hasLaunchCode(): boolean {
  return window.location.hash.startsWith(CODE);
}

/** Trade the one-time code in the address for a token, and clear the address. */
export async function startSession(): Promise<void> {
  if (!hasLaunchCode()) return;
  const code = window.location.hash.slice(CODE.length);
  history.replaceState(null, "", "/");
  try {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(8000),
    });
    // A used code must not throw away a session that still works.
    if (!response.ok) return;
    const { token } = (await response.json()) as { token: string };
    localStorage.setItem(TOKEN, token);
  } catch {
    // The page itself reports that Pertune cannot be reached.
  }
}
