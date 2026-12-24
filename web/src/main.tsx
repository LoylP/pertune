import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { hasLaunchCode, startSession } from "./api/session";
import { App } from "./App";
import "./theme.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// Pasting a launch link into an open tab changes the address without a reload.
window.addEventListener("hashchange", () => {
  if (hasLaunchCode()) void startSession().then(() => window.location.reload());
});

await startSession();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
