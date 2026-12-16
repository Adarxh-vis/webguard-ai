import { useEffect } from "react";

import { APP } from "@/config/constants";

export function useDocumentTitle(title?: string, appendAppName = true): void {
  useEffect(() => {
    const previous = document.title;
    const next = title
      ? appendAppName
        ? `${title} · ${APP.name}`
        : title
      : `${APP.name} — ${APP.tagline}`;

    document.title = next;

    return () => {
      document.title = previous;
    };
  }, [title, appendAppName]);
}