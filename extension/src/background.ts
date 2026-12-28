chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined || !tab.url) return;

  const url = new URL(tab.url);

  if (url.protocol !== "https:" && url.protocol !== "http:") return;

  await chrome.sidePanel.setOptions({
    tabId: tab.id,
    path: `index.html?tabId=${tab.id}`,
    enabled: true,
  });

  await chrome.sidePanel.open({
    tabId: tab.id,
  });
});
