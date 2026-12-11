"use client";

/** Shrinks a photo in the browser to a JPEG data URL (keeps uploads small and fast on phones). */
export async function fileToJpeg(file: File, max = 1024, quality = 0.85): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Could not open that image"));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Pulls evenly spaced frames from the first `seconds` of a video, as JPEG data URLs. */
export async function videoFrames(file: File, count: number, seconds = 6, width = 640): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("This video format is not supported by your browser. Try an MP4."));
    });
    const dur = Math.min(seconds, isFinite(v.duration) && v.duration > 0 ? v.duration : seconds);
    const c = document.createElement("canvas");
    const scale = width / v.videoWidth;
    c.width = width;
    c.height = Math.round(v.videoHeight * scale);
    const ctx = c.getContext("2d")!;
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      const t = (dur * (i + 0.5)) / count;
      await new Promise<void>((res) => {
        v.onseeked = () => res();
        v.currentTime = Math.min(t, Math.max(0, v.duration - 0.05));
      });
      ctx.drawImage(v, 0, 0, c.width, c.height);
      out.push(c.toDataURL("image/jpeg", 0.8));
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Stitches frames into a short WebM clip (in the browser) for download. */
export async function framesToWebm(urls: string[], fps = 3): Promise<Blob> {
  const imgs = await Promise.all(
    urls.map(
      (u) =>
        new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image();
          i.crossOrigin = "anonymous";
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = u;
        }),
    ),
  );
  const c = document.createElement("canvas");
  c.width = imgs[0].naturalWidth;
  c.height = imgs[0].naturalHeight;
  const ctx = c.getContext("2d")!;
  const stream = c.captureStream(30);
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
  const rec = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: "video/webm" }))));
  rec.start();
  const frameMs = 1000 / fps;
  const loops = 2;
  for (let l = 0; l < loops; l++) {
    for (let i = 0; i < imgs.length; i++) {
      const a = imgs[i];
      const b = imgs[(i + 1) % imgs.length];
      const start = performance.now();
      // Hold, then a short crossfade into the next frame.
      while (performance.now() - start < frameMs) {
        const p = Math.max(0, (performance.now() - start - frameMs * 0.7) / (frameMs * 0.3));
        ctx.globalAlpha = 1;
        ctx.drawImage(a, 0, 0, c.width, c.height);
        if (p > 0) {
          ctx.globalAlpha = p;
          ctx.drawImage(b, 0, 0, c.width, c.height);
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
    }
  }
  rec.stop();
  return done;
}
