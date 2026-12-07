/* Active-filters summary bar for browse pages (Movies / TV Shows).
   Shows removable pills for each active filter plus a Clear all action.
   Styles live in PageLayout.css (.page__active-filters*). */
const ActiveFilters = ({
  genre, platform, search, yearLabel,
  onClearGenre, onClearPlatform, onClearSearch, onClearYear, onClearAll,
}) => {
  if (!genre && !platform && !search && !yearLabel) return null;
  return (
    <div className="page__active-filters">
      <span className="page__active-filters-label">Active:</span>
      {genre && (
        <button type="button" className="page__filter-pill" onClick={onClearGenre}>
          {genre}<span aria-hidden="true">✕</span>
        </button>
      )}
      {platform && (
        <button type="button" className="page__filter-pill" onClick={onClearPlatform}>
          {platform}<span aria-hidden="true">✕</span>
        </button>
      )}
      {search && (
        <button type="button" className="page__filter-pill" onClick={onClearSearch}>
          “{search}”<span aria-hidden="true">✕</span>
        </button>
      )}
      {yearLabel && (
        <button type="button" className="page__filter-pill" onClick={onClearYear}>
          {yearLabel}<span aria-hidden="true">✕</span>
        </button>
      )}
      <button type="button" className="page__filter-clear" onClick={onClearAll}>
        Clear all
      </button>
    </div>
  );
};

export default ActiveFilters;
