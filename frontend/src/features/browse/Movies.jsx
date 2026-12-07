import { useState, useMemo } from "react";
import { movies as staticMovies, genres, platforms } from "../../shared/data/movies";
import { useCatalog } from "../../shared/services/useCatalog";
import MovieCard from "../../shared/components/MovieCard";
import GenreFilter from "../../shared/components/GenreFilter";
import ActiveFilters from "../../shared/components/ActiveFilters";
import FlixLogo from "../../shared/components/FlixLogo";
import "./PageLayout.css";

const Movies = () => {
  const [activeGenre, setActiveGenre]     = useState(null);
  const [activePlatform, setActivePlatform] = useState(null);
  const [sortBy, setSortBy]               = useState("rating");
  const [search, setSearch]               = useState("");
  const [viewMode, setViewMode]           = useState("grid"); // grid | list
  const [yearRange, setYearRange]         = useState([2000, 2026]);

  const catalog = useCatalog(staticMovies);
  const movies = catalog.length ? catalog : staticMovies;

  const filtered = useMemo(() => {
    return movies
      .filter(m => m.type === "movie")
      .filter(m => !activeGenre    || m.genre.includes(activeGenre))
      .filter(m => !activePlatform || m.platform === activePlatform)
      .filter(m => !search         || m.title.toLowerCase().includes(search.toLowerCase()))
      .filter(m => m.year >= yearRange[0] && m.year <= yearRange[1])
      .sort((a, b) => {
        if (sortBy === "rating") return b.rating - a.rating;
        if (sortBy === "year")   return b.year - a.year;
        if (sortBy === "title")  return a.title.localeCompare(b.title);
        return 0;
      });
  }, [movies, activeGenre, activePlatform, sortBy, search, yearRange]);

  return (
    <div className="page">
      <div className="page__hero">
        <div className="page__hero-content">
          <h1 className="page__title">🎬 Movies</h1>
          <p className="page__subtitle">{filtered.length} titles · filtered from {movies.filter(m=>m.type==="movie").length} movies</p>
        </div>
      </div>

      <div className="page__controls">
        <div className="page__search-row">
          <FlixLogo size="md" className="page__browse-logo" />
          <label className="page__search-bar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              type="search" aria-label="Search movies" placeholder="Search movies..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && <button type="button" onClick={() => setSearch("")} className="page__search-clear" aria-label="Clear search">✕</button>}
          </label>
        </div>

        {/* Genre Pills */}
        <GenreFilter genres={genres} activeGenre={activeGenre} onSelect={setActiveGenre} />

        {/* Platform Filter */}
        <div className="page__platform-filter">
          <button
            className={`page__platform-btn ${!activePlatform ? "active" : ""}`}
            onClick={() => setActivePlatform(null)}
          >All Platforms</button>
          {platforms.map(p => (
            <button key={p}
              className={`page__platform-btn ${activePlatform === p ? "active" : ""}`}
              onClick={() => setActivePlatform(activePlatform === p ? null : p)}
            >{p}</button>
          ))}
        </div>

        <ActiveFilters
          genre={activeGenre}
          platform={activePlatform}
          search={search}
          yearLabel={(yearRange[0] > 2000 || yearRange[1] < 2026) ? `${yearRange[0]}–${yearRange[1]}` : null}
          onClearGenre={() => setActiveGenre(null)}
          onClearPlatform={() => setActivePlatform(null)}
          onClearSearch={() => setSearch("")}
          onClearYear={() => setYearRange([2000, 2026])}
          onClearAll={() => { setActiveGenre(null); setActivePlatform(null); setSearch(""); setYearRange([2000, 2026]); }}
        />

        {/* Sort + View Controls */}
        <div className="page__toolbar">
          <div className="page__sort">
            <label>Sort:</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="rating">Top Rated</option>
              <option value="year">Newest First</option>
              <option value="title">A – Z</option>
            </select>
          </div>

          <div className="page__year-filter">
            <label>Year: {yearRange[0]} – {yearRange[1]}</label>
            <input type="range" min="2000" max="2026" value={yearRange[0]}
              onChange={e => setYearRange([+e.target.value, yearRange[1]])} />
            <input type="range" min="2000" max="2026" value={yearRange[1]}
              onChange={e => setYearRange([yearRange[0], +e.target.value])} />
          </div>

          <div className="page__view-toggle">
            <button className={viewMode === "grid" ? "active" : ""} onClick={() => setViewMode("grid")}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
              </svg>
            </button>
            <button className={viewMode === "list" ? "active" : ""} onClick={() => setViewMode("list")}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/>
                <line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="page__empty">
          <span>🎬</span>
          <h3>No movies found</h3>
          <p>Try adjusting your filters</p>
          <button onClick={() => { setActiveGenre(null); setSearch(""); setActivePlatform(null); }}>
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className={`page__grid ${viewMode === "list" ? "page__grid--list" : ""}`}>
          {filtered.map(movie => (
            viewMode === "list"
              ? <ListCard key={movie.id} movie={movie} />
              : <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      )}
    </div>
  );
};

const ListCard = ({ movie }) => {
  const rColor = r => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";
  return (
    <a href={`/movie/${movie.id}`} className="list-card">
      <img src={movie.poster} alt={movie.title} className="list-card__poster"
        onError={e => { e.target.style.background="#1a1a2e"; e.target.src=""; }} />
      <div className="list-card__info">
        <div className="list-card__top">
          <h3 className="list-card__title">{movie.title}</h3>
          <span className="list-card__rating" style={{ color: rColor(movie.rating) }}>
            ★ {movie.rating > 0 ? movie.rating.toFixed(1) : "NR"}
          </span>
        </div>
        <div className="list-card__meta">
          <span className={`list-card__type list-card__type--${movie.type}`}>
            {movie.type === "tv" ? "TV" : "Movie"}
          </span>
          <span>{movie.year}</span>
          {movie.duration && <span>{movie.duration}</span>}
          {movie.platform && <span className="list-card__platform">{movie.platform}</span>}
        </div>
        <div className="list-card__genres">
          {movie.genre.map(g => <span key={g}>{g}</span>)}
        </div>
        <p className="list-card__desc">{movie.description}</p>
      </div>
    </a>
  );
};

export default Movies;
