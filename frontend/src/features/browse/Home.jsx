import { useEffect, useRef, useState } from "react";
import HeroBanner from "../../shared/components/HeroBanner";
import MovieRow from "../../shared/components/MovieRow";
import InfiniteSlider from "../../shared/components/InfiniteSlider";
import ProvidersSection from "../../shared/components/ProvidersSection";
import { movies as staticMovies } from "../../shared/data/movies";
import { useCatalog } from "../../shared/services/useCatalog";
import "./Home.css";

/* ── Stats counter with animated number roll-up ── */
const STATS = [
  { icon: "🎬", value: 55,     suffix: "+",    label: "Titles" },
  { icon: "📺", value: 25,     suffix: "+",    label: "TV Shows" },
  { icon: "🌐", value: 10,     suffix: "+",    label: "Platforms" },
  { icon: "⭐", value: 9.3,    suffix: "",     label: "Top Rating", decimal: true },
];

const useCountUp = (target, duration = 1400, start = false, decimal = false) => {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime = null;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const prog = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - prog, 3);
      setVal(decimal ? +(eased * target).toFixed(1) : Math.floor(eased * target));
      if (prog < 1) requestAnimationFrame(step);
      else setVal(target);
    };
    requestAnimationFrame(step);
  }, [start, target, duration, decimal]);
  return val;
};

const StatItem = ({ icon, value, suffix, label, decimal, started }) => {
  const animated = useCountUp(value, 1400, started, decimal);
  return (
    <div className="home__stat">
      <span className="home__stat-icon">{icon}</span>
      <span className="home__stat-val">
        {decimal ? animated.toFixed(1) : animated}{suffix}
      </span>
      <span className="home__stat-label">{label}</span>
    </div>
  );
};

const StatsBar = () => {
  const [started, setStarted] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStarted(true); },
      { threshold: 0.3 }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="home__stats" ref={ref}>
      {STATS.map((s) => (
        <StatItem key={s.label} {...s} started={started} />
      ))}
    </div>
  );
};

/* ── Section divider ── */
const Divider = ({ label }) => (
  <div className="home__divider">
    <div className="home__divider-line" />
    {label && <span className="home__divider-label">{label}</span>}
    <div className="home__divider-line" />
  </div>
);

const Home = () => {
  const catalog = useCatalog(staticMovies);
  const movies = catalog.length ? catalog : staticMovies;

  const trendingMovies = [...movies].filter(m => m.type === "movie").sort((a, b) => b.rating - a.rating).slice(0, 16);
  const trendingTV     = [...movies].filter(m => m.type === "tv").sort((a, b) => b.rating - a.rating).slice(0, 16);
  const topRated       = [...movies].sort((a, b) => b.rating - a.rating).slice(0, 16);
  const newReleases    = [...movies].filter(m => m.year >= 2024).sort((a, b) => b.year - a.year).slice(0, 14);
  const actionMovies   = movies.filter(m => m.genre.includes("Action")).slice(0, 14);
  const horrorMovies   = movies.filter(m => m.genre.includes("Horror") || m.genre.includes("Thriller")).slice(0, 14);
  const indianContent  = movies.filter(m => ["Hindi", "Tamil", "Telugu", "Malayalam"].includes(m.language)).slice(0, 10);

  const comedyMovies  = movies.filter(m => m.genre.includes("Comedy")).slice(0, 12);
  const scifiMovies   = movies.filter(m => m.genre.includes("Sci-Fi")).slice(0, 12);
  const animMovies    = movies.filter(m => m.genre.includes("Animation")).slice(0, 12);
  const crimeShows    = movies.filter(m => m.type === "tv" && m.genre.includes("Crime")).slice(0, 10);
  const nolanMovies   = movies.filter(m => m.director === "Christopher Nolan").slice(0, 6);

  return (
    <div className="home">
      <HeroBanner />

      <div className="home__body">
        {/* ── Stats ── */}
        <StatsBar />

        {/* ── Providers ── */}
        <ProvidersSection />

        {/* ── First infinite banner ── */}
        <InfiniteSlider
          title="🔥 Trending Everywhere"
          movies={[...trendingMovies, ...trendingTV].sort(() => Math.random() - 0.5)}
          speed={40}
        />

        {/* ── Main rows ── */}
        <MovieRow
          title="Trending Movies"
          movies={trendingMovies}
          viewAllPath="/movies"
          accent="red"
        />
        <MovieRow
          title="Popular TV Shows"
          movies={trendingTV}
          viewAllPath="/tv"
          accent="blue"
        />

        <Divider label="TOP PICKS" />

        <MovieRow
          title="⭐ Top Rated of All Time"
          movies={topRated}
          viewAllPath="/top-rated"
          accent="gold"
          showRank
        />
        <MovieRow
          title="🆕 New Releases 2024–2025"
          movies={newReleases}
          viewAllPath="/movies"
          accent="green"
        />

        {/* ── Second infinite banner (slower, reversed direction) ── */}
        <InfiniteSlider
          title="🎬 Top Rated Picks"
          movies={topRated}
          speed={28}
          reverse
        />

        {/* ── Genre rows ── */}
        <MovieRow title="⚡ Action & Thriller" movies={actionMovies}  viewAllPath="/movies" accent="red" />
        <MovieRow title="👻 Horror & Suspense" movies={horrorMovies}  viewAllPath="/movies" accent="red" />
        <MovieRow title="😂 Comedy"            movies={comedyMovies}  viewAllPath="/movies" accent="gold" />
        <MovieRow title="🚀 Sci-Fi Universe"   movies={scifiMovies}   viewAllPath="/movies" accent="blue" />
        <MovieRow title="🎨 Animation"         movies={animMovies}    viewAllPath="/movies" accent="green" />

        <Divider label="CRIME & DRAMA" />

        <MovieRow title="🕵️ Crime & Drama"    movies={crimeShows}    viewAllPath="/tv"     accent="red" />

        {/* ── Indian content ── */}
        {indianContent.length > 0 && (
          <>
            <Divider label="DESI PICKS" />
            <MovieRow
              title="🇮🇳 Top Indian Content"
              movies={indianContent}
              viewAllPath="/tv"
              accent="gold"
            />
          </>
        )}

        {/* ── Director spotlight ── */}
        {nolanMovies.length > 0 && (
          <MovieRow
            title="🎥 Christopher Nolan Universe"
            movies={nolanMovies}
            viewAllPath="/movies"
            accent="blue"
          />
        )}

        {/* ── Third infinite banner ── */}
        <InfiniteSlider
          title="🌍 World Cinema"
          movies={movies.filter(m => m.language !== "English").concat(
            movies.filter(m => m.language === "English").slice(0, 8)
          )}
          speed={32}
        />
      </div>
    </div>
  );
};

export default Home;
