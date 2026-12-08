import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { featuredMovies as staticFeatured } from "../data/movies";
import { useCatalog } from "../services/useCatalog";
import "./HeroBanner.css";

/* Carousels must not auto-advance when the OS asks for reduced motion. */
const useReducedMotion = () => {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
};

const HeroBanner = () => {
  const catalog = useCatalog(staticFeatured);
  const featuredMovies = (() => {
    const featured = catalog.filter(m => m.featured);
    return featured.length ? featured : staticFeatured;
  })();
  const [current, setCurrent] = useState(0);
  const [prev, setPrev] = useState(null);
  const [direction, setDirection] = useState("next");
  const [animating, setAnimating] = useState(false);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion();
  const timerRef = useRef(null);

  const startTimer = () => {
    clearInterval(timerRef.current);
    if (reducedMotion) return;
    timerRef.current = setInterval(() => {
      if (!paused) goNext();
    }, 7000);
  };

  useEffect(() => {
    startTimer();
    return () => clearInterval(timerRef.current);
  }, [current, paused, reducedMotion]);

  const goTo = (index, dir = "next") => {
    if (animating || index === current) return;
    setDirection(dir);
    setAnimating(true);
    setPrev(current);
    setTimeout(() => {
      setCurrent(index);
      setPrev(null);
      setAnimating(false);
    }, 600);
  };

  const goNext = () => goTo((current + 1) % featuredMovies.length, "next");
  const goPrev = () => goTo((current - 1 + featuredMovies.length) % featuredMovies.length, "prev");

  const movie = featuredMovies[current % featuredMovies.length] || featuredMovies[0];

  const getRatingColor = (r) => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";
  const ratingPct = Math.round((movie.rating / 10) * 100);

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured titles"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onTouchCancel={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      {/* Background Slides */}
      {featuredMovies.map((m, i) => (
        <div
          key={m.id}
          className={`hero__slide ${i === current ? "hero__slide--active" : ""}
            ${i === prev ? `hero__slide--exit hero__slide--exit-${direction}` : ""}
          `}
        >
          <img src={m.backdrop} alt={m.title} className="hero__bg-img"
            onError={e => { e.target.src = m.poster; }} />
          <div className="hero__overlay" />
        </div>
      ))}

      {/* Noise grain texture */}
      <div className="hero__grain" />

      {/* Content */}
      <div className={`hero__content ${animating ? "hero__content--out" : "hero__content--in"}`}>
        {/* Top Tags */}
        <div className="hero__tags">
          <span className={`hero__badge hero__badge--${movie.type}`}>
            {movie.type === "tv" ? "● TV Series" : "● Movie"}
          </span>
          {movie.platform && (
            <span className="hero__platform-tag">{movie.platform}</span>
          )}
        </div>

        <h1 className="hero__title">{movie.title}</h1>

        {/* Meta Row */}
        <div className="hero__meta">
          {/* Rating Circle */}
          <div className="hero__rating-wrap">
            <svg className="hero__rating-svg" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2.5" />
              <circle
                cx="18" cy="18" r="15.9"
                fill="none"
                stroke={getRatingColor(movie.rating)}
                strokeWidth="2.5"
                strokeDasharray={`${ratingPct} ${100 - ratingPct}`}
                strokeDashoffset="25"
                strokeLinecap="round"
              />
            </svg>
            <span className="hero__rating-num" style={{ color: getRatingColor(movie.rating) }}>
              {movie.rating > 0 ? movie.rating.toFixed(1) : "NR"}
            </span>
          </div>
          <div className="hero__meta-info">
            <span className="hero__year">{movie.year}</span>
            {movie.duration && <span className="hero__dot">·</span>}
            {movie.duration && <span className="hero__duration">{movie.duration}</span>}
            {movie.language && <span className="hero__dot">·</span>}
            {movie.language && <span className="hero__lang">{movie.language}</span>}
          </div>
        </div>

        {/* Genres */}
        <div className="hero__genres">
          {movie.genre.slice(0, 4).map(g => (
            <span key={g} className="hero__genre">{g}</span>
          ))}
        </div>

        <p className="hero__desc">{movie.description}</p>

        {/* Cast */}
        {movie.cast && (
          <div className="hero__cast">
            <span className="hero__cast-label">Cast:</span>
            <span className="hero__cast-names">{movie.cast.map(c => (typeof c === "string" ? c : c.name)).filter(Boolean).join(", ")}</span>
          </div>
        )}

        {/* Actions */}
        <div className="hero__actions">
          <Link to={`/movie/${movie.id}`} className="hero__btn-play">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
            Watch Now
          </Link>
          <Link to={`/movie/${movie.id}`} className="hero__btn-info">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>
            </svg>
            More Info
          </Link>
          <button className="hero__btn-icon" aria-label="Add to watchlist">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Side Thumbnail Nav */}
      <div className="hero__thumbs">
        {featuredMovies.map((m, i) => (
          <button
            key={m.id}
            className={`hero__thumb ${i === current ? "hero__thumb--active" : ""}`}
            onClick={() => goTo(i, i > current ? "next" : "prev")}
          >
            <img src={m.poster} alt={m.title}
              onError={e => { e.target.style.background = "#1a1a2e"; }} />
            <div className="hero__thumb-overlay">
              <span className="hero__thumb-title">{m.title}</span>
            </div>
            {i === current && <div className="hero__thumb-progress" />}
          </button>
        ))}
      </div>

      {/* Arrow Controls */}
      <button className="hero__arrow hero__arrow--l" aria-label="Previous featured title" onClick={() => { goPrev(); startTimer(); }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <button className="hero__arrow hero__arrow--r" aria-label="Next featured title" onClick={() => { goNext(); startTimer(); }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M9 18l6-6-6-6"/>
        </svg>
      </button>

      {/* Progress Dots — visual dot stays small, tap area is enlarged in CSS */}
      <div className="hero__dots" role="tablist" aria-label="Choose featured title">
        {featuredMovies.map((m, i) => (
          <button key={i}
            className={`hero__dot ${i === current ? "hero__dot--active" : ""}`}
            role="tab"
            aria-label={`Show ${m.title}`}
            aria-selected={i === current}
            onClick={() => goTo(i, i > current ? "next" : "prev")}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroBanner;
