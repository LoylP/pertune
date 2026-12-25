import { useEffect, useState } from "react";

import { useWork } from "./state";

const WITH_BUTTONS_MS = 12_000;
const TEXT_ONLY_MS = 5000;

/** What just happened, and how to take it back. Stays while the user points at it. */
export function Toast() {
  const { message, hush } = useWork();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!message || held) return;
    const time = message.actions.length > 0 || message.bad ? WITH_BUTTONS_MS : TEXT_ONLY_MS;
    const timer = setTimeout(hush, time);
    return () => clearTimeout(timer);
  }, [message, held, hush]);

  return (
    <div className="toast" role={message?.bad ? "alert" : "status"}>
      {message && (
        <div
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <span>{message.text}</span>
          {message.actions.map(({ name, run }) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setHeld(false);
                hush();
                run();
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
