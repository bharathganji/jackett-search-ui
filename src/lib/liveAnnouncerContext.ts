import { createContext } from "react";

export interface LiveAnnouncerContextValue {
  announcePolite: (message: string) => void;
  announceAssertive: (message: string) => void;
  clearPolite: (expectedMessage?: string) => void;
}

const noop = () => {};

export const LiveAnnouncerContext = createContext<LiveAnnouncerContextValue>({
  announcePolite: noop,
  announceAssertive: noop,
  clearPolite: noop,
});
