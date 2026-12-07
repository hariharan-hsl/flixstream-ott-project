import { useState } from "react";
import { movies as staticMovies } from "../../shared/data/movies";
import { useCatalog } from "../../shared/services/useCatalog";
import MovieCard from "../../shared/components/MovieCard";
import InfiniteSlider from "../../shared/components/InfiniteSlider";
import "./PageLayout.css";
import "./Trending.css";

const Trending = () => {
  const [activeTab, setActiveTab] = useState("all");
  const catalog = useCatalog(staticMovies);
  const movies = catalog.length ? catalog : staticMovies;

  const tabs = [
    { id: "all",    label: "All",        icon: "🔥" },
    { id: "movie",  label: "Movies",     icon: "🎬" },
    { id: "tv",     label: "TV Shows",   icon: "📺" },
    { id: "2026",   label: "2026",       icon: "✨" },
    { id: "2024",   label: "2024",       icon: "📅" },
  ];

  const getList = () => {
    let list = [...movies];
    if (activeTab === "movie")  list = list.filter(m => m.type === "movie");
    if (activeTab === "tv")     list = list.filter(m => m.type === "tv");
    if (activeTab === "2026")   list = list.filter(m => m.year >= 2026);
    if (activeTab === "2024")   list = list.filter(m => m.year === 2024 || m.year === 2025);
    return list.sort((a, b) => b.rating - a.rating);
  };

  const list = getList();
  const topThree = list.slice(0, 3);
  const rest = list.slice(3);

  const rColor = r => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";

  return (
    <div className="page">
      <div className="page__hero" style={{ background: "linear-gradient(135deg, rgba(245,166,35,0.08) 0%, transparent 60%)" }}>
        <div className="page__hero-content">
          <h1 className="page__title">🔥 Trending Now</h1>
          <p className="page__subtitle">What everyone is watching right now</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="trending__tabs">
        {tabs.map(t => (
          <button key={t.id}
            className={`trending__tab ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Top 3 Podium */}
      {topThree.length >= 3 && (
        <div className="trending__podium">
          {[topThree[1], topThree[0], topThree[2]].map((movie, podiumIdx) => {
            const rank = podiumIdx === 1 ? 1 : podiumIdx === 0 ? 2 : 3;
            const heights = ["280px", "340px", "260px"];
            const labels  = ["🥈", "🥇", "🥉"];
            return (
              <a key={movie.id} href={`/movie/${movie.id}`}
                className={`trending__podium-card trending__podium-card--${rank}`}
                style={{ "--height": heights[podiumIdx] }}
              >
                <div className="trending__podium-medal">{labels[podiumIdx]}</div>
                <div className="trending__podium-poster">
                  <img src={movie.poster} alt={movie.title}
                    onError={e => { e.target.style.background="#1a1a2e"; e.target.src=""; }} />
                  <div className="trending__podium-overlay">
                    <span className="trending__podium-rating" style={{ color: rColor(movie.rating) }}>
                      ★ {movie.rating.toFixed(1)}
                    </span>
                  </div>
                </div>
                <div className="trending__podium-info">
                  <span className="trending__podium-rank">#{rank}</span>
                  <span className="trending__podium-title">{movie.title}</span>
                  <span className="trending__podium-year">{movie.year}</span>
                </div>
                <div className="trending__podium-bar" style={{ "--rank-pct": `${100 - rank * 20}%` }} />
              </a>
            );
          })}
        </div>
      )}

      {/* Remaining as ranked grid */}
      <div className="page__controls">
        <div className="page__grid" style={{ paddingTop: "16px" }}>
          {rest.map((movie, i) => (
            <div key={movie.id} style={{ position: "relative" }}>
              <span className="trending__rank-num">#{i + 4}</span>
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Trending;
