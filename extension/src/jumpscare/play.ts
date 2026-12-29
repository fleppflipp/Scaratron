export function playJumpscare() {
  const id = "scaratron-jumpscare";

  if (document.getElementById(id) || document.hidden) return false;

  const video = document.createElement("video");

  video.id = id;
  video.src = chrome.runtime.getURL("jumpscares/default.mp4");
  video.playsInline = true;
  video.volume = 0.6;

  const MAX_Z_INDEX = "2147483647";

  Object.assign(video.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    background: "black",
    zIndex: MAX_Z_INDEX,
  });

  function remove() {
    video.pause();
    video.remove();
  }

  video.onended = remove;
  video.onerror = remove;
  video.onclick = remove;

  const container = document.fullscreenElement ?? document.body;

  container.appendChild(video);

  setTimeout(remove, 5000);

  //    we turn it into a boolean promise to be able to see if it worked
  return video
    .play()
    .then(() => true)
    .catch(() => {
      remove();
      return false;
    });
}
