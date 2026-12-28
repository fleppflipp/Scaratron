import { createStatistics, type Score } from "../statistics/statistics";

export type Command =
  | { type: "read" | "start" | "stop" | "reset" }
  | { type: "interval"; ms: number };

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
  };
}

export type Snapshot = ReturnType<typeof initialState>;
