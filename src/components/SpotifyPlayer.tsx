import { useCallback, useEffect, useRef, useState } from "react";

// Frank Ocean — channel ORANGE, in Spotify album order.
const PLAYLIST_TRACKS = [
  { uri: "spotify:track:0GAE689kVy7sFT2QWZH1Xa", title: "Start", artist: "Frank Ocean" },
  { uri: "spotify:track:7DfFc7a6Rwfi3YQMRbDMau", title: "Thinkin Bout You", artist: "Frank Ocean" },
  { uri: "spotify:track:6jypaMkKsoc5npsVzxhksl", title: "Fertilizer", artist: "Frank Ocean" },
  { uri: "spotify:track:1HwbgJAU9PZ7YbzKgVgoIF", title: "Sierra Leone", artist: "Frank Ocean" },
  { uri: "spotify:track:6MEDfjHxnVNcYmHe3mM6L2", title: "Sweet Life", artist: "Frank Ocean" },
  { uri: "spotify:track:3iW3y326xuRpNVXzOMBZy5", title: "Not Just Money", artist: "Frank Ocean" },
  { uri: "spotify:track:0725YWm6Z0TpZ6wrNk64Eb", title: "Super Rich Kids", artist: "Frank Ocean, Earl Sweatshirt" },
  { uri: "spotify:track:2ohegz9maxzroKBu9YhcCM", title: "Pilot Jones", artist: "Frank Ocean" },
  { uri: "spotify:track:5lcyIeEfwZTs8Ajw3kdF7P", title: "Crack Rock", artist: "Frank Ocean" },
  { uri: "spotify:track:4QhWbupniDd44EDtnh2bFJ", title: "Pyramids", artist: "Frank Ocean" },
  { uri: "spotify:track:3GZD6HmiNUhxXYf8Gch723", title: "Lost", artist: "Frank Ocean" },
  { uri: "spotify:track:1VMdwVq0yaTc4DeqSCi7DO", title: "White", artist: "Frank Ocean, John Mayer" },
  { uri: "spotify:track:0msrDPXxZpts4FRnoX0bFr", title: "Monks", artist: "Frank Ocean" },
  { uri: "spotify:track:2pMPWE7PJH1PizfgGRMnR9", title: "Bad Religion", artist: "Frank Ocean" },
  { uri: "spotify:track:1fOkmYW3ZFkkjIdOZSf596", title: "Pink Matter", artist: "Frank Ocean, André 3000" },
  { uri: "spotify:track:4YZbVct8l9MnAVIROnLQdx", title: "Forrest Gump", artist: "Frank Ocean" },
  { uri: "spotify:track:05tFLPSXJ1BbqIXy4Jeqfh", title: "End", artist: "Frank Ocean" },
];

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
  const advanced = useRef(false);
  const indexRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const track = PLAYLIST_TRACKS[index];

  const [cover, setCover] = useState<string | null>(
    "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e027aede4855f6d0d738012e2e5",
  );

  const goTo = useCallback((direction: -1 | 1) => {
    const i = (indexRef.current + direction + PLAYLIST_TRACKS.length) % PLAYLIST_TRACKS.length;
    indexRef.current = i;
    setIndex(i);
    setPosition(0);
    setDuration(0);
    setPlaying(false);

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
            if (!isPaused && position < duration - 500) advanced.current = false;
            if (isPaused && duration > 0 && position >= duration - 100 && !advanced.current) {
              advanced.current = true;
              goTo(1);
              return;
            }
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
        <svg className="atlas-wave" aria-hidden="true" viewBox="0 0 26 26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          {[5, 15, 23, 11, 18, 6].map((height, i) => (
            <path key={i} d={`M${3 + i * 4} ${13 - height / 2}v${height}`} />
          ))}
        </svg>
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
  right: max(20px, env(safe-area-inset-right));
  bottom: max(22px, env(safe-area-inset-bottom));
  width: min(clamp(184px, 18vw, 234px), 54svh);
  aspect-ratio: 1;
  container-type: inline-size;
  overflow: hidden;
  isolation: isolate;
  border-radius: 19%;
  corner-shape: superellipse(1.25);
  background: linear-gradient(155deg, #ffffff24, #adbed507 58%, #e9efff13), #11161e59;
  -webkit-backdrop-filter: blur(18px) saturate(155%);
  backdrop-filter: blur(18px) saturate(155%);
  box-shadow: inset 0 1px 1px #ffffff52, inset 0 0 0 1px #ffffff21, 0 8px 28px #0003;
  color: #fff;
  text-align: center;
  font-family: "JetBrains Mono", monospace;
  font-weight: 500;
}
.atlas-audio-disc {
  position: absolute;
  width: 100%;
  aspect-ratio: 1;
  top: -49%;
  left: 0;
  overflow: hidden;
  border-radius: 50%;
  background: #ff7815;
  box-shadow: 0 1px 1px #fff5, 0 6cqw 10cqw #0004;
  animation: disc-spin 24s linear infinite paused;
}
.atlas-audio-disc img { width: 100%; height: 100%; object-fit: cover; }
.atlas-audio-disc::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(circle, #cccbca 8.5%, #f6f4f2 9%, #d9d5dd 10%, #959ba9 10.5% 17%, #fff9 17.5%, #39251770 18%, #ffed9677 20%, transparent 20.5%),
    repeating-radial-gradient(circle, transparent 0 2px, #ffffff0a 3px),
    conic-gradient(#fff0, #fff4, #fff0 28%, #0001, #fff3, #fff0);
}
.atlas-audio-controls {
  position: absolute;
  inset: 0 0 49%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 7%;
  opacity: 0;
  transition: opacity .18s ease;
}
.disc-player:hover .atlas-audio-controls, .atlas-audio-controls:focus-within { opacity: 1; }
@media (hover: none), (pointer: coarse) { .atlas-audio-controls { opacity: 1; } }
.atlas-audio-btn {
  display: grid;
  place-items: center;
  width: 24cqw;
  height: 44px;
  cursor: pointer;
  background: #19191c70;
  color: white;
}
.atlas-audio-btn:first-child { border-radius: 24px 0 0 24px; }
.atlas-audio-btn:last-child { border-radius: 0 24px 24px 0; }
.atlas-audio-btn:enabled:hover { background: #16161ac0; }
.atlas-audio-btn:disabled { opacity: .5; cursor: default; }
.atlas-audio-now { font-size: 5.9cqw; line-height: 1.25; }
.atlas-wave, .atlas-audio-artist, .atlas-audio-title, .atlas-audio-timeline {
  position: absolute;
  left: 50%;
  transform: translate(-50%, -50%);
}
.atlas-wave { top: 59.5%; width: 6.3%; color: #fffa; }
.atlas-audio-artist, .atlas-audio-title {
  width: 92%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.atlas-audio-artist { top: 67.7%; color: #fffb; }
.atlas-audio-title { top: 75.9%; font-weight: 500; }
.atlas-audio-timeline { top: 87.5%; width: 100%; }
.atlas-audio-duration { color: #fffa; }
.atlas-audio-timeline input {
  position: absolute;
  left: 50%;
  top: -2.8cqw;
  transform: translate(-50%, -50%);
  width: 34%;
  height: 23px;
  appearance: none;
  background: linear-gradient(to right, #fff var(--atlas-audio-progress), #fff5 0) center / 100% 2px no-repeat;
  background-size: 28% 2px;
  transition: background-size .18s ease;
  cursor: pointer;
}
.disc-player:hover input, .disc-player input:focus, .disc-player input:active { background-size: 100% 2px; }
.atlas-audio-timeline input::-webkit-slider-thumb { appearance: none; width: 1px; height: 2px; }
.atlas-audio-timeline input::-moz-range-thumb { width: 1px; height: 2px; border: 0; }
@keyframes disc-spin { to { transform: rotate(1turn); } }
@keyframes wave-pulse { to { transform: scaleY(.36); } }
@media (prefers-reduced-motion: no-preference) {
  .disc-player[data-playing="true"] .atlas-audio-disc { animation-play-state: running; }
  .disc-player[data-playing="true"] .atlas-wave path { transform-origin: center; animation: wave-pulse .45s ease-in-out infinite alternate; }
  .atlas-wave path:nth-child(even) { animation-delay: -.3s !important; }
}
@media (max-width: 420px) {
  .disc-player { right: 12px; width: min(46vw, 184px, 54svh); }
  .title-block { left: 12px; max-width: 45vw; }
  .title-place, .title-city { font-size: 11px; letter-spacing: .14em; }
}
`;
