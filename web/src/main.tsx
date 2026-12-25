import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { start } from "./route";
import { load } from "./api/languages";
import { App } from "./App";
import "./theme.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

await start();
await load();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
