import { useEffect, useState } from "react";
import {
  initialState,
  type Command,
  type Request,
  type Snapshot,
} from "../monitoring/messages";

//  it can work in developement mode as just a hosted site or in normal mode as an extension with chrome api as a message sender
const extension = location.protocol === "chrome-extension:";

export function useMonitoring() {
  const [state, setState] = useState(initialState);
  const [id, setId] = useState<number>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let timer = 0;

    async function connect() {
      let windowId = 0;

      if (extension) {
        const win = await chrome.windows.getCurrent();

        if (win.id === undefined) throw new Error("Missing window ID.");

        windowId = win.id;

        const result = await chrome.runtime.sendMessage({
          target: "background",
          type: "prepare",
        });

        if (!result.ok) throw new Error(result.error);
      }

      async function read() {
        if (!active) return;

        try {
          const snapshot = await send(windowId, { type: "read" });

          if (!active) return;

          setId(windowId);
          setState(snapshot);

          timer = window.setTimeout(read, 200);
        } catch (error) {
          setError(String(error));
        }
      }

      await read();
    }

    connect().catch((error) => setError(String(error)));

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  function command(action: Command) {
    if (id === undefined) return;

    send(id, action).catch((error) => setError(String(error)));
  }

  return {
    ...state,
    command,
    error,
    running: state.owner !== null,
    disabled: id === undefined || (state.owner !== null && state.owner !== id),
  };
}

async function send(windowId: number, command: Command): Promise<Snapshot> {
  const message: Request = {
    target: "monitor",
    windowId,
    command,
  };

  if (extension) return chrome.runtime.sendMessage(message);

  // if ran on dev mode then there is no message
  const { handle } = await import("../monitoring/monitoring");

  return handle(message);
}
