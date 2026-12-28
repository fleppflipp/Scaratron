import { handle } from "./monitoring/monitoring";
import type { Request } from "./monitoring/messages";

chrome.runtime.onMessage.addListener((message: Request, _sender, reply) => {
  if (message.target !== "monitor") return;

  reply(handle(message));
});
