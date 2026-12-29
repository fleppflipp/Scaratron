import { createStatistics, type Score } from "../statistics/statistics";
import { defaultSettings, type Settings } from "../jumpscare/trigger";

export type Command =
  | { type: "read" | "start" | "stop" | "reset" | "test" }
  | { type: "interval"; ms: number }
  | { type: "settings"; settings: Partial<Settings> };

export type Request = {
  target: "monitor";
  windowId: number;
  command: Command;
};

export function initialState() {
  return {
    owner: null as number | null,
    status: "Idle",
    info: "",
    timing: "",
    interval: 200,
    scores: [] as Score[],
    labels: [] as string[],
    statistics: createStatistics(),
    camera: "",
    face: "",
    settings: { ...defaultSettings },
    jumpscareError: "",
  };
}

export type Snapshot = ReturnType<typeof initialState>;
