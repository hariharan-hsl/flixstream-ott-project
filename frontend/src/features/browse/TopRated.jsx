import { useState } from "react";
import { movies as staticMovies } from "../../shared/data/movies";
import { useCatalog } from "../../shared/services/useCatalog";
import MovieCard from "../../shared/components/MovieCard";
import "./PageLayout.css";
import "./TopRated.css";

const TopRated = () => {
  const [filter, setFilter] = useState("all");
  const catalog = useCatalog(staticMovies);
  const movies = catalog.length ? catalog : staticMovies;

  const list = [...movies]
    .filter(m => filter === "all" || m.type === filter)
    .sort((a, b) => b.rating - a.rating);

  const rColor = r => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";

  return (
    <div className="page">
      <div className="page__hero" style={{ background: "linear-gradient(135deg, rgba(33,208,122,0.08) 0%, transparent 60%)" }}>
        <div className="page__hero-content">
          <h1 className="page__title">⭐ Top Rated</h1>
          <p className="page__subtitle">The highest rated titles across all platforms</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="toprated__filter">
        {[
          { id: "all",   label: "All" },
          { id: "movie", label: "Movies" },
          { id: "tv",    label: "TV Shows" },
        ].map(t => (
          <button key={t.id}
            className={`toprated__filter-btn ${filter === t.id ? "active" : ""}`}
            onClick={() => setFilter(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Top 1 Hero */}
      {list[0] && (
        <div className="toprated__hero">
          <div className="toprated__hero-backdrop">
            <img src={list[0].backdrop || list[0].poster} alt={list[0].title}
              onError={e => { e.target.src = list[0].poster; }} />
            <div className="toprated__hero-overlay" />
          </div>
          <div className="toprated__hero-content">
            <div className="toprated__hero-crown">👑 #1 All Time</div>
            <img src={list[0].poster} alt={list[0].title} className="toprated__hero-poster"
              onError={e => { e.target.style.background="#1a1a2e"; }} />
            <div className="toprated__hero-info">
              <h2 className="toprated__hero-title">{list[0].title}</h2>
              <div className="toprated__hero-rating" style={{ color: rColor(list[0].rating) }}>
                ★ {list[0].rating.toFixed(1)} / 10
              </div>
              <div className="toprated__hero-genres">
                {list[0].genre.map(g => <span key={g}>{g}</span>)}
              </div>
              <p className="toprated__hero-desc">{list[0].description}</p>
              <a href={`/movie/${list[0].id}`} className="toprated__hero-btn">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                Watch Now
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Rest of the list */}
      <div className="toprated__list">
        <div className="page__grid">
          {list.slice(1).map((movie, i) => (
            <div key={movie.id} className="toprated__item">
              <span className="toprated__rank" style={{ color: rColor(movie.rating) }}>#{i + 2}</span>
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TopRated;
