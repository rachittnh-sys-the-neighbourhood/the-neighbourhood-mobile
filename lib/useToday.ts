import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { localDateKey, msUntilTomorrow } from "./localDate";

/**
 * Today's local date, kept current while the app stays open. Tabs never
 * unmount, so anything that read the date once at mount kept showing
 * yesterday's plan the next morning. The timer covers midnight in the
 * foreground; AppState covers waking from the background, where timers
 * don't run.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localDateKey());

  useEffect(() => {
    const sync = () => setToday(localDateKey());
    const timer = setTimeout(sync, msUntilTomorrow());
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [today]);

  return today;
}
