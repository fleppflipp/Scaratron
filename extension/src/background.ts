import type { Request } from "./monitoring/messages";
import { playJumpscare } from "./jumpscare/play";

void chrome.sidePanel.setPanelBehavior({
  openPanelOnActionClick: true,
});

let creating: Promise<void> | undefined;

async function ensureDocument() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });

  if (contexts.length) return;

  creating ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: [
        chrome.offscreen.Reason.USER_MEDIA,
        chrome.offscreen.Reason.WORKERS,
      ],
      justification: "Run local camera inference while the panel is closed.",
    })
    .finally(() => {
      creating = undefined;
    });

  await creating;
}

async function showJumpscare(windowId: number) {
  const win = await chrome.windows.get(windowId);

  // only showing jumpscare on the original window where it was opened
  if (!win.focused) return false;

  const [tab] = await chrome.tabs.query({
    active: true,
    windowId,
  });

  if (tab?.id === undefined) return false;

  //  asking the chrome api to execute the video playing script
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: playJumpscare,
  });

  return result?.result === true;
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.target !== "background") return;

  if (message.type === "prepare") {
    ensureDocument().then(
      () => reply({ ok: true }),
      (error) => reply({ ok: false, error: String(error) }),
    );

    return true;
  }

  if (message.type === "jumpscare") {
    showJumpscare(message.windowId).then(
      (ok) => reply({ ok }),
      (error) => reply({ ok: false, error: String(error) }),
    );

    return true;
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  const request: Request = {
    target: "monitor",
    windowId,
    command: { type: "stop" },
  };

  void chrome.runtime.sendMessage(request).catch(() => {
    // The monitoring document may not exist yet, or already
  });
});
