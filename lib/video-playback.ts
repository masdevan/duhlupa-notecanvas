export function resolveUnknownDuration(video: HTMLVideoElement) {
  if (Number.isFinite(video.duration)) {
    return;
  }
  const restore = () => {
    video.removeEventListener("timeupdate", restore);
    video.currentTime = 0;
  };
  video.addEventListener("timeupdate", restore);
  video.currentTime = Number.MAX_SAFE_INTEGER;
}
