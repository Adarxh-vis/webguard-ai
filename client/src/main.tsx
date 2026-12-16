import React from "react";
import ReactDOM from "react-dom/client";

import { App } from "./App";
import "./styles/globals.css";

async function enableMocking() {
  const { env } = await import("@/config/env");
  if (!env.enableMockApi) return;

  const { worker } = await import("../tests/mocks/browser");
  return worker.start({
    onUnhandledRequest: "bypass",
    quiet: true,
  });
}

async function bootstrap() {
  try {
    await enableMocking();

    const root = document.getElementById("root");
    if (!root) {
      throw new Error("Root element #root not found in index.html");
    }

    ReactDOM.createRoot(root).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  } catch (error) {
    console.error("[WebGuard AI] Fatal bootstrap error:", error);
    document.body.innerHTML = `
      <div style="padding:2rem;font-family:sans-serif;text-align:center;color:#dc2626">
        <h1>Failed to start application</h1>
        <p>${error instanceof Error ? error.message : "Unknown error"}</p>
      </div>
    `;
  }
}

void bootstrap();