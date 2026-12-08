import { useState, useMemo } from "react";
import { movies as staticMovies, genres, platforms } from "../../shared/data/movies";
import { useCatalog } from "../../shared/services/useCatalog";
import MovieCard from "../../shared/components/MovieCard";
import GenreFilter from "../../shared/components/GenreFilter";
import ActiveFilters from "../../shared/components/ActiveFilters";
import PageHero from "../../shared/components/PageHero";
import "./PageLayout.css";

const TVShows = () => {
  const [activeGenre,    setActiveGenre]    = useState(null);
  const [activePlatform, setActivePlatform] = useState(null);
  const [sortBy,         setSortBy]         = useState("rating");
  const [search,         setSearch]         = useState("");
  const [viewMode,       setViewMode]       = useState("grid");

  const catalog = useCatalog(staticMovies);
  const movies = catalog.length ? catalog : staticMovies;
  const heroShow = movies.find(m => m.type === "tv" && m.backdrop);

  const filtered = useMemo(() => {
    return movies
      .filter(m => m.type === "tv")
      .filter(m => !activeGenre    || m.genre.includes(activeGenre))
      .filter(m => !activePlatform || m.platform === activePlatform)
      .filter(m => !search         || m.title.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => {
        if (sortBy === "rating") return b.rating - a.rating;
        if (sortBy === "year")   return b.year - a.year;
        if (sortBy === "title")  return a.title.localeCompare(b.title);
        return 0;
      });
  }, [movies, activeGenre, activePlatform, sortBy, search]);

  const tvGenres = [...new Set(movies.filter(m => m.type === "tv").flatMap(m => m.genre))];

  return (
    <div className="page">
      <PageHero image={heroShow?.backdrop} accent="#1a6ef5">
          <h1 className="page__title">📺 TV Shows</h1>
          <p className="page__subtitle">{filtered.length} series · filtered from {movies.filter(m=>m.type==="tv").length} shows</p>
      </PageHero>

      <div className="page__controls">
        <div className="page__search-bar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            type="text" placeholder="Search TV shows..."
            value={search} onChange={e => setSearch(e.target.value)}
          />
          {search && <button onClick={() => setSearch("")} className="page__search-clear">✕</button>}
        </div>

        <GenreFilter genres={tvGenres} activeGenre={activeGenre} onSelect={setActiveGenre} />

        <div className="page__platform-filter">
          <button className={`page__platform-btn ${!activePlatform ? "active" : ""}`}
            onClick={() => setActivePlatform(null)}>All Platforms</button>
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
          onClearGenre={() => setActiveGenre(null)}
          onClearPlatform={() => setActivePlatform(null)}
          onClearSearch={() => setSearch("")}
          onClearAll={() => { setActiveGenre(null); setActivePlatform(null); setSearch(""); }}
        />

        <div className="page__toolbar">
          <div className="page__sort">
            <label>Sort:</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="rating">Top Rated</option>
              <option value="year">Newest First</option>
              <option value="title">A – Z</option>
            </select>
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
          <span>📺</span>
          <h3>No shows found</h3>
          <p>Try adjusting your filters</p>
          <button onClick={() => { setActiveGenre(null); setSearch(""); setActivePlatform(null); }}>
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className={`page__grid ${viewMode === "list" ? "page__grid--list" : ""}`}>
          {filtered.map(m => <MovieCard key={m.id} movie={m} />)}
        </div>
      )}
    </div>
  );
};

export default TVShows;
