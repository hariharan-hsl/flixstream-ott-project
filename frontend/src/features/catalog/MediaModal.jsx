import { useEffect, useMemo, useRef, useState } from "react";
import "./MediaModal.css";

/** Convert a trailer URL into a playable embed/video source. */
export const getTrailerSource = (rawUrl) => {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  const yt =
    url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) {
    return {
      kind: "iframe",
      url: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&modestbranding=1`,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) {
    return { kind: "iframe", url: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1` };
  }

  if (/\.(mp4|webm|ogv|m4v)(\?|#|$)/i.test(url)) {
    return { kind: "video", type: "mp4", url };
  }
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    return { kind: "video", type: "hls", url };
  }

  return { kind: "iframe", url };
};

const isHlsUrl = (url, type) =>
  type === "hls" || /\.m3u8(\?|#|$)/i.test(String(url || ""));

/** Build the playable source, honouring an explicit type from the API. */
const buildSource = (rawUrl, explicitType) => {
  const url = String(rawUrl || "").trim();
  if (!url) return null;
  if (explicitType === "hls") return { kind: "video", type: "hls", url };
  if (explicitType === "mp4" || explicitType === "webm") {
    return { kind: "video", type: "mp4", url };
  }
  return getTrailerSource(url);
};

const MediaModal = ({ open, title = "", url = "", type = "auto", onClose }) => {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const source = useMemo(() => buildSource(url, type), [url, type]);

  // Close on Escape + lock background scroll while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // On-demand loading: the media source is attached only after the modal
  // opens. HLS.js is imported lazily so it never affects the initial bundle.
  useEffect(() => {
    if (!open || !source || source.kind !== "video") return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    setStatus("loading");

    const attachNative = () => {
      video.src = source.url;
      video.load();
    };

    if (isHlsUrl(source.url, source.type) && !video.canPlayType("application/vnd.apple.mpegurl")) {
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (Hls.isSupported()) {
            const hls = new Hls({
              maxBufferLength: 30,
              maxMaxBufferLength: 60,
              enableWorker: true,
            });
            hls.loadSource(source.url);
            hls.attachMedia(video);
            hls.on(Hls.Events.ERROR, (_evt, data) => {
              if (data?.fatal) setStatus("error");
            });
            hlsRef.current = hls;
          } else {
            attachNative();
          }
        })
        .catch(attachNative);
    } else {
      attachNative();
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [open, source]);

  if (!open) return null;

  return (
    <div className="media-modal" role="dialog" aria-modal="true" aria-label={title || "Video player"} onClick={onClose}>
      <div className="media-modal__panel" onClick={(e) => e.stopPropagation()}>
        <div className="media-modal__head">
          <span className="media-modal__title">{title || "Video"}</span>
          <button className="media-modal__close" onClick={onClose} aria-label="Close player">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="media-modal__stage">
          {!source ? (
            <div className="media-modal__message">No video source is available for this title.</div>
          ) : source.kind === "iframe" ? (
            <iframe
              className="media-modal__frame"
              src={source.url}
              title={title || "Trailer"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <>
              {status === "loading" && (
                <div className="media-modal__loading" aria-live="polite">
                  <span className="media-modal__spinner" /> Loading video…
                </div>
              )}
              {status === "error" && (
                <div className="media-modal__message">
                  This video could not be played in the browser.{" "}
                  <a href={source.url} target="_blank" rel="noopener noreferrer">Open the source</a>
                </div>
              )}
              <video
                ref={videoRef}
                className="media-modal__video"
                controls
                playsInline
                autoPlay
                preload="metadata"
                onCanPlay={() => setStatus("ready")}
                onError={() => setStatus("error")}
              />
            </>
          )}
        </div>

        <div className="media-modal__note">
          {source && source.kind === "iframe"
            ? "Trailer streamed from the original video host."
            : "Playback uses an authorised, short-lived signed link. Do not download or redistribute this content."}
        </div>
      </div>
    </div>
  );
};

export default MediaModal;
