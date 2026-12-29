import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYLIST_TRACKS } from "@/data/playlist";

import { createServerFn } from "@tanstack/react-start";

const getArtwork = createServerFn({ method: "GET" })
  .validator((index: number) => index)
  .handler(async ({ data }) => {
    if (!Number.isInteger(data) || !PLAYLIST_TRACKS[data]) return null;
    const id = PLAYLIST_TRACKS[data].uri.split(":").pop();
    const url = new URL("https://open.spotify.com/oembed");
    url.searchParams.set("url", "https://open.spotify.com/track/" + id);
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const { thumbnail_url } = await response.json();
    return typeof thumbnail_url === "string" ? thumbnail_url : null;
  });

type EmbedController = {
  togglePlay: () => void;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  loadUri: (uri: string) => void;
  addListener: (
    event: string,
    cb: (e: { data: { isPaused: boolean; position: number; duration: number } }) => void,
  ) => void;
};

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: {
      createController: (
        el: HTMLElement,
        opts: { uri: string; width: string | number; height: string | number },
        cb: (c: EmbedController) => void,
      ) => void;
    }) => void;
  }
}

export function SpotifyPlayer() {
  const hostRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<EmbedController | null>(null);
  const playTimerRef = useRef<number | null>(null);
  const indexRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const track = PLAYLIST_TRACKS[index];

  const [cover, setCover] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setCover(null);
    getArtwork({ data: index })
      .then((url) => { if (active) setCover(url); })
      .catch(() => { /* The metallic disc doubles as the fallback. */ });
    return () => { active = false; };
  }, [index]);

  const goTo = useCallback((direction: -1 | 1) => {
    const i = (indexRef.current + direction + PLAYLIST_TRACKS.length) % PLAYLIST_TRACKS.length;
    indexRef.current = i;
    setIndex(i);
    setPosition(0);
    setDuration(0);
    setPlaying(true);

    const controller = ctrlRef.current;
    if (!controller) return;

    if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    controller.loadUri(PLAYLIST_TRACKS[i].uri);
    playTimerRef.current = window.setTimeout(() => {
      controller.play();
      playTimerRef.current = null;
    }, 75);
  }, []);

  useEffect(() => {
    let cancelled = false;

    window.onSpotifyIframeApiReady = (api) => {
      if (cancelled || !hostRef.current) return;
      api.createController(
        hostRef.current,
        { uri: PLAYLIST_TRACKS[0].uri, width: "100%", height: 80 },
        (controller) => {
          ctrlRef.current = controller;
          setReady(true);
          controller.addListener("playback_update", (e) => {
            const { isPaused, position, duration } = e.data;
            setPlaying(!isPaused);
            setPosition(position);
            setDuration(duration);
          });
        },
      );
    };

    if (!document.getElementById("spotify-iframe-api")) {
      const s = document.createElement("script");
      s.id = "spotify-iframe-api";
      s.src = "https://open.spotify.com/embed/iframe-api/v1";
      s.async = true;
      document.body.appendChild(s);
    }

    return () => {
      cancelled = true;
      if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    };
  }, [goTo]);

  const toggle = () => {
    const controller = ctrlRef.current;
    if (!controller) return;

    controller.togglePlay();
  };

  const seek = (milliseconds: number) => {
    setPosition(milliseconds);
    ctrlRef.current?.seek(Math.floor(milliseconds / 1000));
  };

  const formatTime = (milliseconds: number) => {
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "0:00";
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  };

  return (
    <section className="disc-player" aria-label="Music player" data-playing={playing}>
      <style>{discStyles}</style>
      <div className="atlas-audio-disc" aria-hidden="true">
        {cover && <img src={cover} alt="" onError={() => setCover(null)} />}
      </div>
      <div className="atlas-audio-embed" aria-hidden>
        <div ref={hostRef} />
      </div>

      <div className="atlas-audio-controls">
        <button
          type="button"
          className="atlas-audio-btn"
          onClick={() => goTo(-1)}
          disabled={!ready}
          aria-label="Previous track"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <rect x="5" y="6" width="3" height="12" rx="1" />
            <path d="M19 6.5v11l-9-5.5 9-5.5z" />
          </svg>
        </button>

        <button
          type="button"
          className="atlas-audio-btn atlas-audio-btn-main"
          onClick={toggle}
          disabled={!ready}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="atlas-audio-btn"
          onClick={() => goTo(1)}
          disabled={!ready}
          aria-label="Next track"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M5 6.5v11l9-5.5-9-5.5z" />
            <rect x="16" y="6" width="3" height="12" rx="1" />
          </svg>
        </button>
      </div>

      <div className="atlas-audio-now">
        <div className="atlas-audio-artist" title={track.artist}>{track.artist}</div>
        <div className="atlas-audio-title" title={`${track.title} — ${track.artist}`}>
          {track.title}
        </div>
        <div className="atlas-audio-timeline">
          <span>{formatTime(position)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={1000}
            value={Math.min(position, Math.max(duration, 1))}
            onChange={(event) => seek(Number(event.currentTarget.value))}
            disabled={!ready || duration <= 0}
            aria-label="Seek through current track"
            style={
              {
                "--atlas-audio-progress": `${duration ? (position / duration) * 100 : 0}%`,
              } as React.CSSProperties
            }
          />
          <span className="atlas-audio-duration"> / {formatTime(duration)}</span>
        </div>
      </div>
    </section>
  );
}

const discStyles = `
.disc-player .atlas-audio-embed {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0.001;
  pointer-events: none;
  left: 0;
  bottom: 0;
}

.disc-player {
  position: fixed;
  z-index: 1000;
  right: max(12px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  width: clamp(156px, 20vw, 216px);
  container-type: inline-size;
  overflow: hidden;
  border-radius: 17% / 15%;
  background: linear-gradient(155deg, #c6c1bc, #f4f2ef);
  box-shadow: inset 0 0 0 1px #fff5, 0 10px 32px #0005;
  color: #272422;
  text-align: center;
  font: 500 13px/1.35 "JetBrains Mono", monospace;
}
.disc-player .atlas-audio-disc {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  margin-top: -49%;
  border-radius: 50%;
  overflow: hidden;
  background: repeating-radial-gradient(circle, transparent 0 2px, #ffffff22 3px),
    conic-gradient(#61584d, #abb4c8, #fff1bb, #856959, #282a32, #61584d);
  box-shadow: 0 1px 1px #0004, 0 9px 18px #40342838;
  animation: disc-spin 24s linear infinite paused;
}
.disc-player .atlas-audio-disc img { width: 100%; height: 100%; object-fit: cover; }
.disc-player .atlas-audio-disc::after {
  content: "";
  position: absolute;
  inset: 36%;
  border-radius: 50%;
  background: radial-gradient(circle, #c7c4bf 30%, #ede8e5 32% 40%, #9699a5 42% 59%, #fff9 61%, transparent 63%),
    conic-gradient(#5c493b99, #efe7ff99, #d1b440aa, #37242299, #5c493b99);
}
@keyframes disc-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: no-preference) {
  .disc-player[data-playing="true"] .atlas-audio-disc { animation-play-state: running; }
}
.disc-player .atlas-audio-controls { display: flex; justify-content: center; margin-top: 3cqw; }
.disc-player .atlas-audio-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  color: #655f59;
}
.disc-player .atlas-audio-btn-main { color: #211f1e; }
.disc-player .atlas-audio-btn:hover:enabled { background: #0001; }
.disc-player .atlas-audio-btn:disabled { opacity: .5; cursor: default; }
.disc-player .atlas-audio-now { padding: 0 8% 8%; }
.disc-player .atlas-audio-title, .disc-player .atlas-audio-artist {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: max(12px, 6.4cqw);
}
.disc-player .atlas-audio-artist, .disc-player .atlas-audio-duration { color: #716c67; }
.disc-player .atlas-audio-title { margin-top: 2px; font-weight: 700; }
.disc-player .atlas-audio-timeline { gap: 0; display: flex; flex-wrap: wrap; justify-content: center; white-space: pre; }
.disc-player .atlas-audio-timeline input {
  order: -1;
  flex: 0 0 64%;
  width: 64%;
  margin: 0 18%;
  height: 22px;
  appearance: none;
  background: linear-gradient(to right, #544f4b var(--atlas-audio-progress), #27242230 0) center / 100% 3px no-repeat;
  cursor: pointer;
}
.disc-player .atlas-audio-timeline input:disabled { cursor: default; }
.disc-player .atlas-audio-timeline input::-webkit-slider-thumb {
  appearance: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #544f4b;
}
.disc-player .atlas-audio-timeline input::-moz-range-thumb { width: 7px; height: 7px; background: #544f4b; border: 0; }
@media (min-width: 701px) {
  .disc-player { right: 24px; bottom: 24px; }
}
@media (max-width: 400px) {
  .title-block { left: 12px; max-width: calc(100vw - 190px); }
  .title-place, .title-city { font-size: 11px; letter-spacing: .14em; }
}
@media (max-height: 370px) {
  .disc-player .atlas-audio-disc { margin-top: -72%; }
}
`;
