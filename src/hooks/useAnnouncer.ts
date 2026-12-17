import { useContext } from "react";

import { LiveAnnouncerContext } from "@/lib/liveAnnouncerContext";

export function useAnnouncer() {
  return useContext(LiveAnnouncerContext);
}
