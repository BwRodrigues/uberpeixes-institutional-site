export function createYouTubePlayer(
  videoId: string,
  title: string,
  playInline = false,
): HTMLIFrameElement {
  const frame = document.createElement("iframe");
  const url = `https://www.youtube-nocookie.com/embed/${videoId}`;
  frame.src = playInline ? `${url}?autoplay=1&playsinline=1` : url;
  frame.title = title;
  frame.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  return frame;
}
