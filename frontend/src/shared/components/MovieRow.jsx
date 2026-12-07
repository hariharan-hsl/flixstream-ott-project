import { useRef } from "react";
import { Link } from "react-router-dom";
import MovieCard from "./MovieCard";
import "./MovieRow.css";

const MovieRow = ({ title, movies, viewAllPath, showRank = false, accent = "red" }) => {
  const rowRef = useRef(null);

  const scroll = (dir) => {
    if (rowRef.current) {
      rowRef.current.scrollBy({ left: dir * 700, behavior: "smooth" });
    }
  };

  return (
    <section className="row">
      <div className="row__header">
        <div className="row__title-wrap">
          <div className={`row__accent row__accent--${accent}`} />
          <h2 className="row__title">{title}</h2>
        </div>
        {viewAllPath && (
          <Link to={viewAllPath} className="row__view-all">
            See all
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </Link>
        )}
      </div>

      <div className="row__wrapper">
        <button className="row__arrow row__arrow--l" onClick={() => scroll(-1)} aria-label="Left">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>

        <div className="row__track" ref={rowRef}>
          {movies.map((movie, i) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              rank={showRank ? i + 1 : undefined}
            />
          ))}
        </div>

        <button className="row__arrow row__arrow--r" onClick={() => scroll(1)} aria-label="Right">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M9 18l6-6-6-6"/>
          </svg>
        </button>
      </div>
    </section>
  );
};

export default MovieRow;
