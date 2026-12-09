import { useState, useEffect, useRef } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import ConfirmModal from "./ConfirmModal";
import api from "../../shared/services/api";

const CATEGORIES = ["Action","Adventure","Animation","Comedy","Crime","Documentary","Drama","Fantasy","History","Horror","Mystery","Romance","Sci-Fi","Superhero","Thriller","War"];
const LANGS      = ["English","Hindi","Korean","Spanish","French","German","Japanese","Tamil","Telugu","Bengali"];

const EMPTY_FORM = {
  title:"", description:"", poster:"", backdrop:"", trailerUrl:"",
  category:"Action", year: new Date().getFullYear(), language:"English",
  duration:"", rating:7.0, type:"movie", featured:false,
  director:"", platform:"Netflix",
};

/* ── Movie Form Modal ── */
const MovieFormModal = ({ open, initial, onClose, onSaved }) => {
  const [form, setForm]     = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    setForm(initial ? { ...EMPTY_FORM, ...initial } : EMPTY_FORM);
  }, [initial, open]);

  if (!open) return null;

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const onUploadField = (field) => async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const r = await api.uploadImage(file);
      setForm(f => ({ ...f, [field]: r.url }));
      toast("Image uploaded!", "success");
    } catch (err) {
      toast(err.message || "Image upload failed.", "error");
    }
    e.target.value = "";
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast("Title is required", "error");
    if (!form.description?.trim()) return toast("Description is required", "error");
    const rating = parseFloat(form.rating);
    if (Number.isNaN(rating) || rating < 0 || rating > 10) return toast("Rating must be between 0 and 10", "error");
    const year = parseInt(form.year, 10);
    if (Number.isNaN(year) || year < 1900 || year > 2035) return toast("Enter a valid release year", "error");
    setSaving(true);
    try {
      let saved;
      if (initial?._id) {
        const r = await api.updateMovie(initial._id, form);
        saved = r.movie;
      } else {
        const r = await api.createMovie({ ...form, genre: [form.category], rating: parseFloat(form.rating), year: parseInt(form.year) });
        saved = r.movie;
      }
      toast(initial ? "Movie updated!" : "Movie added!", "success");
      onSaved(saved, !!initial);
      onClose();
    } catch (err) {
      toast(err.message || "Could not save movie. Please check the form and try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal adm-modal--lg" onClick={e => e.stopPropagation()}>
        <ToastContainer />
        <div className="adm-modal__header">
          <div className="adm-modal__title">{initial ? "✏️ Edit Movie" : "➕ Add New Movie"}</div>
          <button className="adm-modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <form className="adm-form" onSubmit={submit}>
          <div className="adm-form-grid">
            {/* Title */}
            <div className="adm-field adm-field--full">
              <label className="adm-label">Movie / Series Title *</label>
              <input name="title" value={form.title} onChange={change} className="adm-input" placeholder="e.g. Oppenheimer" required />
            </div>
            {/* Poster */}
            <div className="adm-field">
              <label className="adm-label">Poster URL</label>
              <input name="poster" value={form.poster} onChange={change} className="adm-input" placeholder="https://image.tmdb.org/..." />
              {form.poster && (
                <img src={form.poster} alt="poster" className="adm-poster-preview" style={{ marginTop: 8 }}
                  onError={e => { e.target.style.display = "none"; }} />
              )}
              <input type="file" accept="image/*" className="adm-input" style={{ marginTop: 8 }}
                onChange={onUploadField("poster")} aria-label="Upload poster image" />
            </div>
            {/* Backdrop */}
            <div className="adm-field">
              <label className="adm-label">Banner / Backdrop URL</label>
              <input name="backdrop" value={form.backdrop} onChange={change} className="adm-input" placeholder="https://image.tmdb.org/..." />
              {form.backdrop && (
                <img src={form.backdrop} alt="backdrop"
                  style={{ width: "100%", height: 80, objectFit: "cover", borderRadius: 8, marginTop: 8, background: "#1e1e2a" }}
                  onError={e => { e.target.style.display = "none"; }} />
              )}
              <input type="file" accept="image/*" className="adm-input" style={{ marginTop: 8 }}
                onChange={onUploadField("backdrop")} aria-label="Upload banner image" />
            </div>
            {/* Category */}
            <div className="adm-field">
              <label className="adm-label">Category / Genre</label>
              <select name="category" value={form.category} onChange={change} className="adm-select">
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            {/* Type */}
            <div className="adm-field">
              <label className="adm-label">Type</label>
              <select name="type" value={form.type} onChange={change} className="adm-select">
                <option value="movie">Movie</option>
                <option value="tv">TV Series</option>
              </select>
            </div>
            {/* Year */}
            <div className="adm-field">
              <label className="adm-label">Release Year</label>
              <input type="number" name="year" value={form.year} onChange={change} className="adm-input" min="1900" max="2030" />
            </div>
            {/* Duration */}
            <div className="adm-field">
              <label className="adm-label">Duration</label>
              <input name="duration" value={form.duration} onChange={change} className="adm-input" placeholder="2h 30m" />
            </div>
            {/* Language */}
            <div className="adm-field">
              <label className="adm-label">Language</label>
              <select name="language" value={form.language} onChange={change} className="adm-select">
                {LANGS.map(l => <option key={l}>{l}</option>)}
              </select>
            </div>
            {/* Rating */}
            <div className="adm-field">
              <label className="adm-label">IMDb Rating (0–10)</label>
              <input type="number" name="rating" value={form.rating} onChange={change} className="adm-input" min="0" max="10" step="0.1" />
            </div>
            {/* Platform */}
            <div className="adm-field">
              <label className="adm-label">Platform</label>
              <input name="platform" value={form.platform} onChange={change} className="adm-input" placeholder="Netflix, Disney+..." />
            </div>
            {/* Director */}
            <div className="adm-field">
              <label className="adm-label">Director</label>
              <input name="director" value={form.director} onChange={change} className="adm-input" placeholder="Director name" />
            </div>
            {/* Trailer */}
            <div className="adm-field adm-field--full">
              <label className="adm-label">Trailer URL</label>
              <input name="trailerUrl" value={form.trailerUrl || ""} onChange={change} className="adm-input" placeholder="https://youtube.com/watch?v=... (optional)" />
            </div>
            {/* Featured */}
            <div className="adm-field" style={{ justifyContent: "center" }}>
              <label className="adm-label">Featured on Homepage?</label>
              <label className="adm-toggle" style={{ marginTop: 8 }}>
                <div className={`adm-toggle__track ${form.featured ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setForm(f => ({ ...f, featured: !f.featured }))}>
                  <div className="adm-toggle__thumb" />
                </div>
                <span className="adm-toggle__label">{form.featured ? "Yes — Featured" : "No"}</span>
              </label>
            </div>
            {/* Description */}
            <div className="adm-field adm-field--full">
              <label className="adm-label">Description</label>
              <textarea name="description" value={form.description} onChange={change} className="adm-textarea" placeholder="Movie synopsis..." />
            </div>
          </div>

          <div className="adm-modal__footer">
            <button type="button" className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {saving ? "Saving…" : initial ? "Update Movie" : "Add Movie"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ── Main AdminMovies ── */
const AdminMovies = () => {
  const [movies,   setMovies]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [catFilter, setCat]     = useState("");
  const [typeFilter, setType]   = useState("");
  const [viewMode, setViewMode] = useState("grid"); // grid | list
  const [editItem, setEditItem] = useState(null);
  const [addOpen,  setAddOpen]  = useState(false);
  const [delItem,  setDelItem]  = useState(null);
  const [delBusy,  setDelBusy]  = useState(false);
  const { toast, ToastContainer } = useToast();

  // Load movies from MongoDB (admin CRUD source of truth).
  // Run `npm run seed` in server/ once to populate the catalog.
  useEffect(() => {
    (async () => {
      try {
        const r = await api.getMovies("?includeUnpublished=true&limit=1000");
        setMovies(r.movies || []);
      } catch (err) {
        toast(err.message || "Could not load movies from the server.", "error");
      }
    })().finally(() => setLoading(false));
  }, []);

  const filtered = movies.filter(m => {
    const q = search.toLowerCase();
    if (search && !m.title?.toLowerCase().includes(q)) return false;
    if (catFilter && m.category !== catFilter) return false;
    if (typeFilter && m.type !== typeFilter) return false;
    return true;
  });

  const handleSaved = (saved, isEdit) => {
    if (isEdit) {
      setMovies(prev => prev.map(m => (m._id === saved._id ? saved : m)));
    } else {
      setMovies(prev => [saved, ...prev]);
    }
  };

  const handleDelete = async () => {
    if (!delItem) return;
    setDelBusy(true);
    try {
      await api.deleteMovie(delItem._id);
      setMovies(prev => prev.filter(m => m._id !== delItem._id));
      toast(`"${delItem.title}" deleted`, "success");
      setDelItem(null);
    } catch (err) {
      toast(err.message || "Could not delete movie.", "error");
    } finally {
      setDelBusy(false);
    }
  };

  const rColor = (r) => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";

  return (
    <AdminLayout>
      <ToastContainer />
      <ConfirmModal
        open={!!delItem}
        title="Delete Movie"
        message={`Are you sure you want to delete "${delItem?.title}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDelItem(null)}
        loading={delBusy}
      />
      <MovieFormModal
        open={addOpen || !!editItem}
        initial={editItem}
        onClose={() => { setAddOpen(false); setEditItem(null); }}
        onSaved={handleSaved}
      />

      {/* Header */}
      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>🎬 Movie Management</h1>
          <p>{filtered.length} of {movies.length} titles</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="adm-btn adm-btn--secondary" onClick={() => setViewMode(v => v === "grid" ? "list" : "grid")}>
            {viewMode === "grid" ? "📋 List View" : "🃏 Grid View"}
          </button>
          <button className="adm-btn adm-btn--primary" onClick={() => setAddOpen(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
            Add Movie
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="adm-filter-row">
        <div className="adm-search" style={{ flex: 1, maxWidth: 360 }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input placeholder="Search by title..." value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch("")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer" }}>✕</button>}
        </div>
        <select className="adm-select" value={catFilter} onChange={e => setCat(e.target.value)} style={{ minWidth: 160 }}>
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <select className="adm-select" value={typeFilter} onChange={e => setType(e.target.value)} style={{ minWidth: 130 }}>
          <option value="">All Types</option>
          <option value="movie">Movies</option>
          <option value="tv">TV Series</option>
        </select>
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="adm-movie-grid">
          {Array(8).fill(0).map((_, i) => (
            <div key={i} style={{ borderRadius: 14, overflow: "hidden" }}>
              <div className="adm-skeleton" style={{ width: "100%", aspectRatio: "2/3" }} />
              <div style={{ padding: "10px 12px" }}>
                <div className="adm-skeleton" style={{ height: 12, marginBottom: 8 }} />
                <div className="adm-skeleton" style={{ height: 10, width: "60%" }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="adm-empty">
          <div className="adm-empty__icon">🎬</div>
          <h3>No movies found</h3>
          <p>Try adjusting your search or filters</p>
          <button className="adm-btn adm-btn--primary" style={{ marginTop: 8 }} onClick={() => { setSearch(""); setCat(""); setType(""); }}>
            Clear Filters
          </button>
        </div>
      )}

      {/* Grid View */}
      {!loading && filtered.length > 0 && viewMode === "grid" && (
        <div className="adm-movie-grid">
          {filtered.map(movie => (
            <div key={movie._id} className="adm-movie-card">
              <div style={{ position: "relative" }}>
                <img
                  src={movie.poster}
                  alt={movie.title}
                  className="adm-movie-card__poster"
                  onError={e => { e.target.src = ""; e.target.style.background = "linear-gradient(135deg,#1a1a2e,#0f3460)"; }}
                  loading="lazy"
                />
                <span className={`adm-badge adm-badge--${movie.type}`}
                  style={{ position: "absolute", top: 8, left: 8 }}>
                  {movie.type === "tv" ? "TV" : "Film"}
                </span>
                {movie.featured && (
                  <span style={{ position: "absolute", top: 8, right: 8, background: "#f5a623", color: "#000", fontSize: 9, fontWeight: 900, padding: "2px 6px", borderRadius: 4 }}>
                    FEATURED
                  </span>
                )}
              </div>
              <div className="adm-movie-card__info">
                <div className="adm-movie-card__title">{movie.title}</div>
                <div className="adm-movie-card__meta">
                  <span className="adm-movie-card__year">{movie.year}</span>
                  <span className="adm-movie-card__rating" style={{ color: rColor(movie.rating) }}>
                    ★ {Number(movie.rating || 0).toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="adm-movie-card__actions">
                <button className="adm-btn adm-btn--secondary adm-btn--sm" style={{ flex: 1 }}
                  onClick={() => setEditItem(movie)}>✏️ Edit</button>
                <button className="adm-btn adm-btn--danger adm-btn--sm"
                  onClick={() => setDelItem(movie)}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {!loading && filtered.length > 0 && viewMode === "list" && (
        <div className="adm-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Poster</th><th>Title</th><th>Category</th>
                  <th>Type</th><th>Year</th><th>Rating</th>
                  <th>Featured</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(movie => (
                  <tr key={movie._id}>
                    <td>
                      <img src={movie.poster} alt="" className="adm-poster-preview"
                        style={{ width: 40, height: 60 }}
                        onError={e => { e.target.style.display = "none"; }} loading="lazy" />
                    </td>
                    <td>
                      <strong>{movie.title}</strong>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>
                        {movie.director || "—"}
                      </div>
                    </td>
                    <td><span className="adm-badge adm-badge--basic" style={{ fontSize: 10 }}>{movie.category}</span></td>
                    <td><span className={`adm-badge adm-badge--${movie.type}`}>{movie.type === "tv" ? "TV" : "Film"}</span></td>
                    <td>{movie.year}</td>
                    <td style={{ color: rColor(movie.rating), fontWeight: 700 }}>★ {Number(movie.rating || 0).toFixed(1)}</td>
                    <td>{movie.featured ? <span className="adm-badge adm-badge--active">Yes</span> : <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 12 }}>No</span>}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditItem(movie)}>✏️ Edit</button>
                        <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setDelItem(movie)}>🗑️ Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminMovies;
