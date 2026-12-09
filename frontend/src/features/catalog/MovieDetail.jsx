import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { movies as staticMovies } from "../../shared/data/movies";
import { useCatalog, normalizeMovie } from "../../shared/services/useCatalog";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";
import FlixLogo from "../../shared/components/FlixLogo";
import MovieCard from "../../shared/components/MovieCard";
import MediaModal, { getTrailerSource } from "./MediaModal";
import "./MovieDetail.css";

/* ── Animated counter hook ── */
const useCountUp = (target, duration = 1200, started = false) => {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!started || !target) return;
    let startTime = null;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const prog = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - prog, 3);
      setVal(+(eased * target).toFixed(1));
      if (prog < 1) requestAnimationFrame(step);
      else setVal(target);
    };
    requestAnimationFrame(step);
  }, [started, target, duration]);
  return val;
};

/* ── Cast Photo Card ── */
const CastCard = ({ member, index }) => {
  const [loaded,  setLoaded]  = useState(false);
  const [imgErr,  setImgErr]  = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.1 }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const initials = member.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const gradients = [
    "linear-gradient(135deg,#e50914,#b80710)",
    "linear-gradient(135deg,#1a6ef5,#0d47d9)",
    "linear-gradient(135deg,#21d07a,#0ea35e)",
    "linear-gradient(135deg,#f5a623,#d4891c)",
    "linear-gradient(135deg,#9333ea,#7c3aed)",
    "linear-gradient(135deg,#06b6d4,#0891b2)",
  ];
  const bg = gradients[index % gradients.length];

  return (
    <div
      ref={ref}
      className={`cast-card ${visible ? "cast-card--visible" : ""}`}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="cast-card__photo-wrap">
        {!loaded && !imgErr && <div className="cast-card__skeleton" />}
        {!imgErr ? (
          <img
            src={member.photo}
            alt={member.name}
            loading="lazy"
            className={`cast-card__photo ${loaded ? "loaded" : ""}`}
            onLoad={() => setLoaded(true)}
            onError={() => { setImgErr(true); setLoaded(true); }}
          />
        ) : (
          <div className="cast-card__fallback" style={{ background: bg }}>
            <span>{initials}</span>
          </div>
        )}
        <div className="cast-card__overlay">
          <span className="cast-card__role-tag">{member.role}</span>
        </div>
      </div>
      <div className="cast-card__info">
        <span className="cast-card__name">{member.name}</span>
        <span className="cast-card__role">{member.role}</span>
      </div>
    </div>
  );
};

/* ── Main Detail Component ── */
const MovieDetail = () => {
  const { id }      = useParams();
  const navigate    = useNavigate();
  const { user }    = useAuth();
  const catalog     = useCatalog(staticMovies);
  const [dbLookup, setDbLookup] = useState(null);
  const isRemoteId = id && String(id).length >= 12 && !/^\d+$/.test(String(id));
  const currentLookup = dbLookup?.id === id ? dbLookup : null;
  const movie = currentLookup?.movie
    || catalog.find(m => String(m.id) === String(id));

  // Titles added in the Admin Dashboard have MongoDB ids — fetch directly.
  useEffect(() => {
    let alive = true;
    if (!isRemoteId) return () => { alive = false; };
    api.getMovie(id)
      .then(data => {
        if (!alive) return;
        setDbLookup({
          id,
          movie: data.movie ? normalizeMovie(data.movie) : null,
        });
      })
      .catch(error => {
        if (!alive) return;
        setDbLookup({ id, movie: null });
        toast.error(error.message || "Could not load this title.");
      });
    return () => { alive = false; };
  }, [id, isRemoteId]);

  const [inWatchlist, setInWatchlist] = useState(false);
  const [inFav,       setInFav]       = useState(false);
  const [bgLoaded,    setBgLoaded]    = useState(false);
  const [activeTab,   setActiveTab]   = useState("overview");
  const [heroVisible, setHeroVisible] = useState(false);
  const [statsOn,     setStatsOn]     = useState(false);
  const [player,      setPlayer]      = useState(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [playBusy,    setPlayBusy]    = useState(false);
  const heroRef  = useRef(null);
  const statsRef = useRef(null);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [id]);

  /* Animate hero in */
  useEffect(() => {
    const t = setTimeout(() => setHeroVisible(true), 100);
    return () => clearTimeout(t);
  }, [id]);

  /* Stats counter trigger.
     Re-runs when the movie becomes available: DB-loaded titles render
     the "not found" block first, so the ref is null on the initial run
     and a [] effect would never attach the observer (score stuck 0.0). */
  useEffect(() => {
    if (!statsRef.current) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setStatsOn(true); },
      { threshold: 0.3 }
    );
    obs.observe(statsRef.current);
    return () => obs.disconnect();
  }, [movie?.id]);

  const ratingCount = useCountUp(movie?.rating ?? 0, 1400, statsOn);

  const isLoadingRemoteMovie = Boolean(isRemoteId && !currentLookup);

  if (isLoadingRemoteMovie) {
    return (
      <div className="detail-loader" role="status" aria-live="polite">
        <div className="detail-loader__brand">
          <span className="detail-loader__orbit" aria-hidden="true" />
          <FlixLogo size="lg" variant="icon" className="detail-loader__logo" />
        </div>
        <span className="sr-only">Loading title</span>
        <span className="detail-loader__progress" aria-hidden="true" />
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="detail-unavailable">
        <FlixLogo size="lg" />
        <h2>This title is unavailable</h2>
        <p>Try browsing the catalog to find something to watch.</p>
        <Link to="/" className="detail-unavailable__link">Browse titles</Link>
      </div>
    );
  }

  const related = catalog
    .filter(m => String(m.id) !== String(movie.id) && (m.genre || []).some(g => (movie.genre || []).includes(g)))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 12);

  const rColor = r => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";
  const rPct   = Math.round((movie.rating / 10) * 100);

  const TABS = [
    { id: "overview", label: "Overview",   icon: "📖" },
    { id: "cast",     label: `Cast (${movie.cast?.length ?? 0})`, icon: "🎭" },
    { id: "details",  label: "Details",    icon: "📋" },
  ];

  const providerLabel =
    movie.source?.provider === "wikimedia" ? "Wikimedia Commons"
    : movie.source?.provider === "internet-archive" ? "Internet Archive"
    : movie.source?.provider === "tmdb" ? "TMDB"
    : "";

  const openTrailer = () => {
    if (!getTrailerSource(movie.trailerUrl)) {
      toast("No trailer is available for this title yet.", { icon: "🎞️" });
      return;
    }
    setTrailerOpen(true);
  };

  const startPlayback = async () => {
    if (!user) {
      toast("Sign in to start streaming.", { icon: "🔐" });
      navigate("/signin", { state: { from: `/movie/${movie.id}` } });
      return;
    }
    if (!movie.playbackAvailable) {
      if (getTrailerSource(movie.trailerUrl)) {
        toast("Full movie is not available yet — playing the trailer.", { icon: "🎞️" });
        setTrailerOpen(true);
      } else {
        toast("Streaming playback is not available for this title yet.", { icon: "🎬" });
      }
      return;
    }
    setPlayBusy(true);
    try {
      const res = await api.getPlayback(movie.id);
      setPlayer({ url: res.url, type: res.type, title: movie.title });
    } catch (err) {
      if (err.status === 402) {
        toast.error("An active subscription is required to stream this title.");
        navigate("/pricing");
      } else {
        toast.error(err.message || "Could not start playback.");
      }
    } finally {
      setPlayBusy(false);
    }
  };

  return (
    <div className="detail">

      {/* ── Cinematic Backdrop ── */}
      <div className="detail__backdrop" aria-hidden="true">
        <img
          src={movie.backdrop}
          alt=""
          className={`detail__backdrop-img ${bgLoaded ? "loaded" : ""}`}
          onLoad={() => setBgLoaded(true)}
          onError={e => { e.currentTarget.src = movie.poster; }}
        />
        <div className="detail__backdrop-vignette" />
        <div className="detail__backdrop-noise" />
      </div>

      {/* ── Top Nav ── */}
      <div className="detail__topnav">
        <button className="detail__back" onClick={() => navigate(-1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M19 12H5M12 5l-7 7 7 7"/>
          </svg>
          Back
        </button>
        <nav className="detail__breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">›</span>
          <Link to={movie.type === "tv" ? "/tv" : "/movies"}>
            {movie.type === "tv" ? "TV Shows" : "Movies"}
          </Link>
          <span aria-hidden="true">›</span>
          <span>{movie.title}</span>
        </nav>
      </div>

      {/* ── Hero Section ── */}
      <div
        ref={heroRef}
        className={`detail__hero ${heroVisible ? "detail__hero--visible" : ""}`}
      >
        {/* Poster Column */}
        <div className="detail__poster-col">
          <div className="detail__poster-wrap">
            <img
              src={movie.poster}
              alt={`${movie.title} poster`}
              className="detail__poster"
              onError={e => {
                e.currentTarget.style.display = "none";
                e.currentTarget.nextElementSibling?.style && (e.currentTarget.nextElementSibling.style.display = "flex");
              }}
            />
            <div className="detail__poster-fallback">
              <span>{movie.title.charAt(0)}</span>
            </div>
            <div className="detail__poster-glow" aria-hidden="true" />
            {/* Rating badge on poster */}
            <div className="detail__poster-rating" style={{ color: rColor(movie.rating) }}>
              <svg viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15" fill="rgba(0,0,0,0.75)" stroke="rgba(255,255,255,0.08)" strokeWidth="2"/>
                <circle cx="18" cy="18" r="15" fill="none" stroke={rColor(movie.rating)} strokeWidth="2.5"
                  strokeDasharray={`${rPct * 0.94} 94`} strokeDashoffset="23.5" strokeLinecap="round"
                  style={{ transform: "rotate(-90deg)", transformOrigin: "50% 50%" }}/>
              </svg>
              <span>{movie.rating.toFixed(1)}</span>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="detail__quick-actions">
            <button
              className={`detail__qa-btn ${inWatchlist ? "active" : ""}`}
              onClick={() => setInWatchlist(!inWatchlist)}
              aria-pressed={inWatchlist}
            >
              <svg viewBox="0 0 24 24" fill={inWatchlist ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
              </svg>
              <span>{inWatchlist ? "Saved" : "Watchlist"}</span>
            </button>
            <button
              className={`detail__qa-btn ${inFav ? "detail__qa-btn--fav" : ""}`}
              onClick={() => setInFav(!inFav)}
              aria-pressed={inFav}
            >
              <svg viewBox="0 0 24 24" fill={inFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              <span>{inFav ? "Liked" : "Like"}</span>
            </button>
            <button className="detail__qa-btn" onClick={() => { if (navigator.share) navigator.share({ title: movie.title, url: window.location.href }); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
              </svg>
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Info Column */}
        <div className="detail__info-col">
          {/* Type + Platform Badges */}
          <div className="detail__badges">
            <span className={`detail__type-badge detail__type-badge--${movie.type}`}>
              {movie.type === "tv" ? "● TV Series" : "● Movie"}
            </span>
            {movie.platform && (
              <span className="detail__platform-badge">{movie.platform}</span>
            )}
            {movie.language && movie.language !== "English" && (
              <span className="detail__lang-badge">🌐 {movie.language}</span>
            )}
            {movie.year >= 2024 && (
              <span className="detail__new-badge">NEW</span>
            )}
          </div>

          {/* Title */}
          <h1 className="detail__title">{movie.title}</h1>

          {/* Stats Row */}
          <div className="detail__stats-row" ref={statsRef}>
            {/* Animated Score */}
            <div className="detail__score-block">
              <div className="detail__score-wrap">
                <svg className="detail__score-svg" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r="34" fill="rgba(0,0,0,0.5)"
                    stroke="rgba(255,255,255,0.07)" strokeWidth="5"/>
                  <circle cx="40" cy="40" r="34"
                    fill="none"
                    stroke={rColor(movie.rating)}
                    strokeWidth="5"
                    strokeDasharray={`${rPct * 2.135} 213.5`}
                    strokeDashoffset="53"
                    strokeLinecap="round"
                    className="detail__score-circle"
                  />
                </svg>
                <div className="detail__score-inner">
                  <span className="detail__score-num" style={{ color: rColor(movie.rating) }}>
                    {statsOn ? ratingCount.toFixed(1) : "0.0"}
                  </span>
                  <span className="detail__score-label">Score</span>
                </div>
              </div>
              <div className="detail__score-info">
                <div className="detail__stars">
                  {[1,2,3,4,5].map(i => (
                    <svg key={i} viewBox="0 0 24 24" fill={i <= Math.round(movie.rating / 2) ? rColor(movie.rating) : "none"}
                      stroke={rColor(movie.rating)} strokeWidth="1.5" className="detail__star">
                      <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
                    </svg>
                  ))}
                </div>
                <span className="detail__rating-text">User Rating</span>
                <div className="detail__bar-wrap">
                  <div className="detail__bar">
                    <div className="detail__bar-fill" style={{ width: `${rPct}%`, background: rColor(movie.rating) }}/>
                  </div>
                  <span className="detail__bar-pct" style={{ color: rColor(movie.rating) }}>{rPct}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Meta Chips */}
          <div className="detail__meta-chips">
            {[
              { icon: "📅", label: "Year",     value: movie.year },
              { icon: "⏱️", label: "Duration",  value: movie.duration || "N/A" },
              { icon: "🎬", label: "Director",  value: movie.director || "N/A" },
            ].map(({ icon, label, value }) => (
              <div key={label} className="detail__meta-chip">
                <span className="detail__meta-chip-icon">{icon}</span>
                <div className="detail__meta-chip-text">
                  <span className="detail__meta-chip-label">{label}</span>
                  <span className="detail__meta-chip-value">{value}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Genre Pills */}
          <div className="detail__genres">
            {movie.genre.map((g, i) => (
              <Link
                key={g}
                to="/movies"
                className="detail__genre-pill"
                style={{ animationDelay: `${i * 50 + 200}ms` }}
              >
                {g}
              </Link>
            ))}
          </div>

          {/* Play Actions */}
          <div className="detail__play-row">
            <button className="detail__play-btn" onClick={startPlayback} disabled={playBusy}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
              {playBusy ? "Starting…" : "Watch Now"}
            </button>
            <button className="detail__trailer-btn" onClick={openTrailer}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="23 7 16 12 23 17 23 7"/>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
              </svg>
              Trailer
            </button>
          </div>

          {/* Rights / attribution (external titles only) */}
          {movie.isExternal && (
            <div className="detail__rights">
              <span className="detail__rights-badge">RIGHTS</span>
              <div className="detail__rights-body">
                <p className="detail__rights-line">
                  {providerLabel ? `Source: ${providerLabel}` : "External source"}
                  {movie.license?.name ? ` · License: ${movie.license.name}` : ""}
                  {movie.license?.requiresAttribution ? " · Attribution required" : ""}
                  {movie.license?.shareAlike ? " · Share-alike" : ""}
                </p>
                {movie.source?.attribution && (
                  <p className="detail__rights-note">{movie.source.attribution}</p>
                )}
                {movie.source?.sourceUrl && (
                  <a className="detail__rights-link" href={movie.source.sourceUrl} target="_blank" rel="noopener noreferrer">
                    View original source ↗
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="detail__tabs" role="tablist">
            {TABS.map(tab => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`detail__tab ${activeTab === tab.id ? "detail__tab--active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="detail__tab-icon">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="detail__tab-content" role="tabpanel">
            {/* Overview */}
            {activeTab === "overview" && (
              <div className="detail__tab-pane">
                <p className="detail__overview">{movie.description}</p>
              </div>
            )}

            {/* Cast */}
            {activeTab === "cast" && (
              <div className="detail__tab-pane detail__cast-grid">
                {movie.cast && movie.cast.length > 0
                  ? movie.cast.map((member, i) => (
                      <CastCard key={member.name} member={member} index={i} />
                    ))
                  : <p className="detail__no-data">No cast information available</p>
                }
              </div>
            )}

            {/* Details */}
            {activeTab === "details" && (
              <div className="detail__tab-pane">
                <div className="detail__table">
                  {[
                    { icon: "🎞️", key: "Type",      value: movie.type === "tv" ? "TV Series" : "Film" },
                    { icon: "📅", key: "Year",      value: movie.year },
                    { icon: "⏱️", key: "Duration",  value: movie.duration || "N/A" },
                    { icon: "🎭", key: "Genre",     value: movie.genre.join(" · ") },
                    { icon: "🎬", key: "Director",  value: movie.director || "N/A" },
                    { icon: "🌐", key: "Language",  value: movie.language || "English" },
                    { icon: "📺", key: "Platform",  value: movie.platform || "N/A" },
                    { icon: "⭐", key: "Rating",    value: movie.rating > 0 ? `${movie.rating.toFixed(1)} / 10` : "Not Rated", isRating: true },
                    ...(movie.isExternal
                      ? [
                          { icon: "🗂️", key: "Metadata source", value: providerLabel || movie.source?.provider || "External" },
                          { icon: "⚖️", key: "License", value: movie.license?.name || "Unverified" },
                          { icon: "🔐", key: "Streaming rights", value: movie.license?.commercialUseAllowed ? "Commercial use verified" : "Pending verification" },
                        ]
                      : []),
                  ].map(({ icon, key, value, isRating }) => (
                    <div key={key} className="detail__table-row">
                      <span className="detail__table-key">
                        <span className="detail__table-key-icon">{icon}</span>
                        {key}
                      </span>
                      <span
                        className="detail__table-val"
                        style={isRating ? { color: rColor(movie.rating), fontWeight: 800 } : {}}
                      >
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Related Section ── */}
      {related.length > 0 && (
        <section className="detail__related">
          <div className="detail__section-header">
            <div className="detail__section-accent" />
            <h2 className="detail__section-title">More Like This</h2>
            <span className="detail__section-count">{related.length} titles</span>
          </div>
          <div className="detail__related-track">
            {related.map(m => (
              <MovieCard key={m.id} movie={m} />
            ))}
          </div>
        </section>
      )}

      {/* ── On-demand players (source attached only when opened) ── */}
      <MediaModal
        open={trailerOpen}
        title={`${movie.title} — Trailer`}
        url={movie.trailerUrl}
        type="auto"
        onClose={() => setTrailerOpen(false)}
      />
      <MediaModal
        open={Boolean(player)}
        title={`${movie.title} — Streaming`}
        url={player?.url}
        type={player?.type || "auto"}
        onClose={() => setPlayer(null)}
      />
    </div>
  );
};

export default MovieDetail;
