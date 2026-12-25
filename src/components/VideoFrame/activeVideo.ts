// One video at a time. Starting a second one pauses the first, wherever it is
// on the page.
let activeVideo: HTMLMediaElement | null = null;

export function claimPlayback(video: HTMLMediaElement) {
  if (activeVideo && activeVideo !== video && !activeVideo.paused) {
    activeVideo.pause();
  }
  activeVideo = video;
}

export function releasePlayback(video: HTMLMediaElement | null) {
  if (video && activeVideo === video) activeVideo = null;
}

// Full screen and picture-in-picture leave the page's own spot empty, so
// "scrolled away" means nothing there.
export function isShownOutsidePage(video: HTMLVideoElement) {
  const webkitVideo = video as HTMLVideoElement & {
    webkitDisplayingFullscreen?: boolean;
    webkitPresentationMode?: string;
  };
  const fullscreen =
    document.fullscreenElement ||
    (document as Document & { webkitFullscreenElement?: Element | null })
      .webkitFullscreenElement;
  return Boolean(
    fullscreen?.contains(video) ||
      document.pictureInPictureElement === video ||
      webkitVideo.webkitDisplayingFullscreen ||
      webkitVideo.webkitPresentationMode === 'picture-in-picture'
  );
}
