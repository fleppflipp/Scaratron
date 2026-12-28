import type { Request } from "./monitoring/messages";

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

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.target !== "background") return;

  if (message.type === "prepare") {
    ensureDocument().then(
      () => reply({ ok: true }),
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
