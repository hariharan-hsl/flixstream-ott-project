import { useRef } from "react";
import "./GenreFilter.css";

const GenreFilter = ({ genres, activeGenre, onSelect }) => {
  const icons = {
    "Action": "⚡", "Comedy": "😂", "Drama": "🎭", "Sci-Fi": "🚀",
    "Thriller": "🔪", "Horror": "👻", "Romance": "💕", "Adventure": "🗺️",
    "Fantasy": "🧙", "Anime": "🌸", "Animation": "🎨", "Documentary": "🎬", "History": "📜",
    "Crime": "🕵️", "Mystery": "🔍",
  };

  const scrollerRef = useRef(null);
  const scrollBy = (dir) =>
    scrollerRef.current?.scrollBy({ left: dir * 340, behavior: "smooth" });

  return (
    <div className="gfilter-wrap">
      <div className="gfilter" ref={scrollerRef}>
        <div className="gfilter__track">
          <button
            className={`gfilter__btn ${!activeGenre ? "gfilter__btn--active" : ""}`}
            onClick={() => onSelect(null)}
          >
            <span className="gfilter__icon">🎞️</span>
            All
          </button>
          {genres.map(g => (
            <button
              key={g}
              className={`gfilter__btn ${activeGenre === g ? "gfilter__btn--active" : ""}`}
              onClick={() => onSelect(g)}
            >
              {icons[g] && <span className="gfilter__icon">{icons[g]}</span>}
              {g}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="gfilter__arrow gfilter__arrow--l"
        onClick={() => scrollBy(-1)} aria-label="Scroll genres left">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 5-7 7 7 7"/>
        </svg>
      </button>
      <button type="button" className="gfilter__arrow gfilter__arrow--r"
        onClick={() => scrollBy(1)} aria-label="Scroll genres right">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 5 7 7-7 7"/>
        </svg>
      </button>
    </div>
  );
};

export default GenreFilter;
