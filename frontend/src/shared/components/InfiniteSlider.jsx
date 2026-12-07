import { useRef, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./InfiniteSlider.css";

const GRADIENTS = [
  "linear-gradient(135deg,#1a1a2e,#0f3460)",
  "linear-gradient(135deg,#1a0000,#3d0000)",
  "linear-gradient(135deg,#001a1a,#003d3d)",
  "linear-gradient(135deg,#0d0a1f,#2d1b69)",
  "linear-gradient(135deg,#0a1a0a,#1a4a1a)",
  "linear-gradient(135deg,#1a0d00,#4a2d00)",
];

const InfiniteSlider = ({ title, movies, speed = 40, reverse = false }) => {
  const trackRef  = useRef(null);
  const animRef   = useRef(null);
  const posRef    = useRef(reverse ? -(movies.length * 196) : 0);
  const pausedRef = useRef(false);
  const [hovered, setHovered] = useState(null);

  const items = [...movies, ...movies, ...movies];

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const ITEM_W = 196;
    const totalW = movies.length * ITEM_W;
    const dir    = reverse ? 1 : -1;

    // start position in the middle copy so both directions have room
    posRef.current = -totalW;
    track.style.transform = `translateX(${posRef.current}px)`;

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMq  = window.matchMedia("(max-width: 768px)");
    const shouldAnimate = () => !reducedMq.matches && !mobileMq.matches;

    const animate = () => {
      if (!pausedRef.current) {
        posRef.current += dir * (speed / 60);
        // Reset loop
        if (posRef.current <= -(totalW * 2)) posRef.current = -totalW;
        if (posRef.current >= 0)             posRef.current = -totalW;
        track.style.transform = `translateX(${posRef.current}px)`;
      }
      animRef.current = requestAnimationFrame(animate);
    };

    // On phones (and with reduced motion) the strip is a native swipeable
    // overflow row — the JS transform would otherwise trap touch users.
    const onChange = () => {
      cancelAnimationFrame(animRef.current);
      if (shouldAnimate()) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        posRef.current = -totalW;
        track.style.transform = `translateX(${posRef.current}px)`;
      }
    };
    reducedMq.addEventListener("change", onChange);
    mobileMq.addEventListener("change", onChange);
    if (shouldAnimate()) animRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animRef.current);
      reducedMq.removeEventListener("change", onChange);
      mobileMq.removeEventListener("change", onChange);
    };
  }, [movies, speed, reverse]);

  const rColor = (r) => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";

  return (
    <section className="inf-slider">
      {title && (
        <div className="inf-slider__header">
          <div className="inf-slider__accent" />
          <h2 className="inf-slider__title">{title}</h2>
          <span className="inf-slider__badge">{reverse ? "LIVE" : "AUTO"}</span>
        </div>
      )}

      <div
        className="inf-slider__viewport"
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => { pausedRef.current = false; setHovered(null); }}
        onTouchStart={() => { pausedRef.current = true; }}
        onTouchEnd={() => { pausedRef.current = false; }}
      >
        <div className="inf-slider__fade inf-slider__fade--l" />

        <div className="inf-slider__track" ref={trackRef}>
          {items.map((movie, i) => {
            const grad = GRADIENTS[movie.id % GRADIENTS.length];
            const isHov = hovered === i;
            return (
              <Link
                to={`/movie/${movie.id}`}
                key={`${movie.id}-${i}`}
                className={`inf-card ${isHov ? "inf-card--hovered" : ""}`}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              >
                <div className="inf-card__poster-wrap">
                  <InfPoster movie={movie} gradient={grad} />

                  {/* Hover play */}
                  <div className="inf-card__overlay">
                    <div className="inf-card__play">
                      <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z"/>
                      </svg>
                    </div>
                  </div>

                  {/* Badges */}
                  <span className={`inf-card__type inf-card__type--${movie.type}`}>
                    {movie.type === "tv" ? "TV" : "Film"}
                  </span>
                  {movie.rating > 0 && (
                    <span className="inf-card__rating" style={{ color: rColor(movie.rating) }}>
                      ★ {movie.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                <div className="inf-card__info">
                  <span className="inf-card__title">{movie.title}</span>
                  <span className="inf-card__year">{movie.year}</span>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="inf-slider__fade inf-slider__fade--r" />
      </div>
    </section>
  );
};

/* Sub-component: handles loading state + fallback per card */
const InfPoster = ({ movie, gradient }) => {
  const [loaded, setLoaded] = useState(false);
  const [err,    setErr]    = useState(false);

  return (
    <>
      {!loaded && !err && <div className="inf-card__skeleton" />}

      {!err ? (
        <img
          src={movie.poster}
          alt={movie.title}
          loading="lazy"
          decoding="async"
          className={`inf-card__poster ${loaded ? "inf-card__poster--loaded" : ""}`}
          onLoad={() => setLoaded(true)}
          onError={() => { setErr(true); setLoaded(true); }}
        />
      ) : (
        <div className="inf-card__fallback" style={{ background: gradient }}>
          <span>{movie.title.charAt(0)}</span>
        </div>
      )}
    </>
  );
};

export default InfiniteSlider;
