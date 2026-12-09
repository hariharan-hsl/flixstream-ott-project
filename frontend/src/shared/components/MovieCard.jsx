import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import "./MovieCard.css";

// Cinematic fallback gradient based on title initial
const GRADIENTS = [
  "linear-gradient(135deg,#1a1a2e,#16213e,#0f3460)",
  "linear-gradient(135deg,#0d0d0d,#1a0000,#3d0000)",
  "linear-gradient(135deg,#0a0a0a,#001a1a,#003d3d)",
  "linear-gradient(135deg,#0d0a1f,#1a1035,#2d1b69)",
  "linear-gradient(135deg,#0a1a0a,#0d2b0d,#1a4a1a)",
  "linear-gradient(135deg,#1a0d00,#2b1a00,#4a2d00)",
];

const MovieCard = ({ movie, rank, size = "normal" }) => {
  const [loaded,  setLoaded]  = useState(false);
  const [imgErr,  setImgErr]  = useState(false);
  const [hovered, setHovered] = useState(false);
  const cardRef = useRef(null);

  const rColor = (r) => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";
  const rPct   = Math.round((movie.rating / 10) * 100);
  const grad   = GRADIENTS[Math.abs(String(movie.title || "").length + Number(movie.year || 0)) % GRADIENTS.length];

  // Subtle 3-D tilt on hover
  const handleMouseMove = (e) => {
    if (!cardRef.current || window.matchMedia("(hover: none)").matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width  - 0.5) * 14;
    const y = ((e.clientY - rect.top)  / rect.height - 0.5) * -14;
    cardRef.current.style.transform = `perspective(600px) rotateY(${x}deg) rotateX(${y}deg) translateY(-8px) scale(1.03)`;
  };

  const handleMouseLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = "";
    setHovered(false);
  };

  return (
    <Link
      to={`/movie/${movie.id}`}
      className={`mcard mcard--${size}`}
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      {rank && <span className="mcard__rank">{rank}</span>}

      <div className="mcard__poster-wrap">
        {/* Skeleton shimmer */}
        {!loaded && !imgErr && <div className="mcard__skeleton" />}

        {/* Actual poster */}
        {!imgErr ? (
          <img
            src={movie.poster}
            alt={movie.title}
            loading="lazy"
            decoding="async"
            className={`mcard__poster ${loaded ? "mcard__poster--loaded" : ""}`}
            onLoad={() => setLoaded(true)}
            onError={() => { setImgErr(true); setLoaded(true); }}
          />
        ) : (
          <div className="mcard__fallback" style={{ background: grad }}>
            <span className="mcard__fallback-letter">
              {movie.title.charAt(0)}
            </span>
            <span className="mcard__fallback-title">{movie.title}</span>
          </div>
        )}

        {/* Cinematic shine sweep on hover */}
        <div className={`mcard__shine ${hovered ? "mcard__shine--active" : ""}`} />

        {/* Type Badge */}
        <span className={`mcard__type mcard__type--${movie.type}`}>
          {movie.type === "tv" ? "TV" : "Film"}
        </span>

        {/* Circular Rating */}
        {movie.rating > 0 && (
          <div className="mcard__rating-badge" style={{ color: rColor(movie.rating) }}>
            <svg className="mcard__rating-ring" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="14" fill="rgba(0,0,0,0.6)"
                stroke="rgba(255,255,255,0.08)" strokeWidth="2.5"/>
              <circle cx="18" cy="18" r="14" fill="none"
                stroke={rColor(movie.rating)} strokeWidth="2.5"
                strokeDasharray={`${rPct * 0.88} 88`}
                strokeDashoffset="22" strokeLinecap="round"/>
            </svg>
            <span>{movie.rating.toFixed(1)}</span>
          </div>
        )}

        {/* Hover Overlay */}
        <div className="mcard__overlay">
          <div className="mcard__overlay-top">
            <div className="mcard__hover-genres">
              {(movie.genre || []).slice(0, 2).map(g => <span key={g}>{g}</span>)}
            </div>
          </div>

          <div className="mcard__overlay-center">
            <button className="mcard__play" aria-label={`Watch ${movie.title}`}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
            </button>
          </div>

          <div className="mcard__overlay-bottom">
            {movie.cast && (
              <p className="mcard__hover-cast">
                {movie.cast.slice(0, 2).map(c => (typeof c === "string" ? c : c.name)).filter(Boolean).join(" · ")}
              </p>
            )}
            {movie.platform && (
              <span className="mcard__hover-platform">{movie.platform}</span>
            )}
          </div>
        </div>
      </div>

      {/* Card Info */}
      <div className="mcard__info">
        <h3 className="mcard__title">{movie.title}</h3>
        <div className="mcard__meta">
          <span className="mcard__year">{movie.year}</span>
          {movie.duration && (
            <>
              <span className="mcard__meta-sep">·</span>
              <span className="mcard__dur">{movie.duration}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
};

export default MovieCard;
