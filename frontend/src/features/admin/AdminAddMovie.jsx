import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import api from "../../shared/services/api";

const CATEGORIES = ["Action","Adventure","Animation","Comedy","Crime","Documentary","Drama","Fantasy","History","Horror","Mystery","Romance","Sci-Fi","Superhero","Thriller","War"];
const LANGS      = ["English","Hindi","Korean","Spanish","French","German","Japanese","Tamil","Telugu","Bengali"];
const PLATFORMS  = ["Netflix","Disney+","HBO Max","Prime Video","Apple TV+","Hulu","MUBI","Theaters","Peacock"];

const EMPTY = {
  title:"", description:"", poster:"", backdrop:"", trailerUrl:"",
  category:"Action", year: new Date().getFullYear(),
  language:"English", duration:"", rating:7.0,
  type:"movie", featured:false, director:"", platform:"Netflix",
};

const AdminAddMovie = () => {
  const [form, setForm]   = useState(EMPTY);
  const [saving, setSave] = useState(false);
  const navigate          = useNavigate();
  const { toast, ToastContainer } = useToast();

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
    if (!form.description.trim()) return toast("Description is required", "error");
    if (!form.poster.trim()) return toast("Poster URL is required", "error");
    const rating = parseFloat(form.rating);
    if (Number.isNaN(rating) || rating < 0 || rating > 10) return toast("Rating must be between 0 and 10", "error");
    const year = parseInt(form.year, 10);
    if (Number.isNaN(year) || year < 1900 || year > 2035) return toast("Enter a valid release year", "error");
    setSave(true);
    try {
      await api.createMovie({
        ...form,
        genre: [form.category],
        rating,
        year,
      });
      toast("Movie added successfully! 🎬", "success");
      setTimeout(() => navigate("/admin/movies"), 1200);
    } catch (err) {
      toast(err.message || "Could not add movie. Please try again.", "error");
    } finally {
      setSave(false);
    }
  };

  const reset = () => setForm(EMPTY);

  return (
    <AdminLayout>
      <ToastContainer />
      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>➕ Add New Movie</h1>
          <p>Fill in the details to add a new title to FlixStream</p>
        </div>
        <button className="adm-btn adm-btn--secondary" onClick={() => navigate("/admin/movies")}>
          ← Back to Movies
        </button>
      </div>

      <div className="adm-grid-addmovie">
        {/* Form */}
        <div className="adm-card">
          <form className="adm-form" onSubmit={submit}>
            {/* Basic Info */}
            <div style={{ marginBottom:4 }}>
              <div className="adm-card__title" style={{ marginBottom:16 }}>
                <div className="adm-card__title-accent"/>📋 Basic Information
              </div>
              <div className="adm-form-grid">
                <div className="adm-field adm-field--full">
                  <label className="adm-label">Movie / Series Title *</label>
                  <input name="title" value={form.title} onChange={change} className="adm-input" placeholder="e.g. Interstellar" required />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Type</label>
                  <select name="type" value={form.type} onChange={change} className="adm-select">
                    <option value="movie">Movie</option>
                    <option value="tv">TV Series</option>
                  </select>
                </div>
                <div className="adm-field">
                  <label className="adm-label">Category *</label>
                  <select name="category" value={form.category} onChange={change} className="adm-select">
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="adm-field">
                  <label className="adm-label">Release Year</label>
                  <input type="number" name="year" value={form.year} onChange={change} className="adm-input" min="1900" max="2030" />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Duration</label>
                  <input name="duration" value={form.duration} onChange={change} className="adm-input" placeholder="2h 30m" />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Language</label>
                  <select name="language" value={form.language} onChange={change} className="adm-select">
                    {LANGS.map(l => <option key={l}>{l}</option>)}
                  </select>
                </div>
                <div className="adm-field">
                  <label className="adm-label">IMDb Rating (0–10)</label>
                  <input type="number" name="rating" value={form.rating} onChange={change} className="adm-input" min="0" max="10" step="0.1" />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Director</label>
                  <input name="director" value={form.director} onChange={change} className="adm-input" placeholder="Director name" />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Platform</label>
                  <select name="platform" value={form.platform} onChange={change} className="adm-select">
                    {PLATFORMS.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Images */}
            <div>
              <div className="adm-card__title" style={{ marginBottom:16, marginTop:4 }}>
                <div className="adm-card__title-accent"/>🖼️ Images
              </div>
              <div className="adm-form-grid">
                <div className="adm-field adm-field--full">
                  <label className="adm-label">Poster URL *</label>
                  <input name="poster" value={form.poster} onChange={change} className="adm-input" placeholder="https://image.tmdb.org/t/p/original/..." required />
                  {form.poster && (
                    <div style={{ marginTop:8, display:"flex", gap:10, alignItems:"flex-start" }}>
                      <img src={form.poster} alt="poster preview"
                        style={{ width:60, height:90, objectFit:"cover", borderRadius:8, border:"1px solid rgba(255,255,255,0.1)", background:"#1e1e2a" }}
                        onError={e => { e.target.style.display="none"; }} />
                      <span style={{ fontSize:11, color:"rgba(255,255,255,0.4)", marginTop:4 }}>Poster Preview</span>
                    </div>
                  )}
                </div>
                <div className="adm-field adm-field--full">
                  <label className="adm-label">Backdrop / Banner URL</label>
                  <input name="backdrop" value={form.backdrop} onChange={change} className="adm-input" placeholder="https://image.tmdb.org/t/p/original/..." />
                  {form.backdrop && (
                    <img src={form.backdrop} alt="backdrop preview"
                      style={{ width:"100%", height:80, objectFit:"cover", borderRadius:8, marginTop:8, border:"1px solid rgba(255,255,255,0.1)", background:"#1e1e2a" }}
                      onError={e => { e.target.style.display="none"; }} />
                  )}
                </div>
                <div className="adm-field adm-field--full">
                  <label className="adm-label">Or upload poster / banner images</label>
                  <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                    <input type="file" accept="image/*" className="adm-input" style={{ flex:1, minWidth:180 }}
                      onChange={onUploadField("poster")} aria-label="Upload poster image" />
                    <input type="file" accept="image/*" className="adm-input" style={{ flex:1, minWidth:180 }}
                      onChange={onUploadField("backdrop")} aria-label="Upload banner image" />
                  </div>
                </div>
                <div className="adm-field adm-field--full">
                  <label className="adm-label">Trailer URL</label>
                  <input name="trailerUrl" value={form.trailerUrl} onChange={change} className="adm-input" placeholder="https://youtube.com/watch?v=... (optional)" />
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <div className="adm-card__title" style={{ marginBottom:16, marginTop:4 }}>
                <div className="adm-card__title-accent"/>📝 Description
              </div>
              <div className="adm-field">
                <textarea name="description" value={form.description} onChange={change} className="adm-textarea" rows={4}
                  placeholder="Write a compelling synopsis for this title..." />
              </div>
            </div>

            {/* Featured toggle */}
            <div style={{ padding:"16px", background:"rgba(255,255,255,0.03)", borderRadius:12, border:"1px solid rgba(255,255,255,0.07)" }}>
              <label className="adm-toggle">
                <div className={`adm-toggle__track ${form.featured ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setForm(f => ({ ...f, featured: !f.featured }))}>
                  <div className="adm-toggle__thumb" />
                </div>
                <div>
                  <div className="adm-toggle__label" style={{ fontWeight:700 }}>Featured on Homepage</div>
                  <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)", marginTop:2 }}>
                    Featured movies appear in the Hero Banner carousel on the homepage.
                  </div>
                </div>
              </label>
            </div>

            {/* Actions */}
            <div style={{ display:"flex", gap:12, paddingTop:4 }}>
              <button type="button" className="adm-btn adm-btn--secondary" onClick={reset}>
                🔄 Reset Form
              </button>
              <button type="submit" className="adm-btn adm-btn--primary" disabled={saving} style={{ flex:1 }}>
                {saving ? (
                  <span style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ width:16, height:16, borderRadius:"50%", border:"2px solid rgba(255,255,255,0.3)", borderTopColor:"#fff", animation:"spin 0.7s linear infinite" }} />
                    Saving…
                  </span>
                ) : "🎬 Add Movie"}
              </button>
            </div>
          </form>
        </div>

        {/* Preview Card */}
        <div>
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom:16 }}>
              <div className="adm-card__title-accent"/>👁️ Preview
            </div>
            <div style={{ background:"#0a0a0f", borderRadius:12, overflow:"hidden", border:"1px solid rgba(255,255,255,0.08)" }}>
              {form.backdrop ? (
                <div style={{ position:"relative", height:120 }}>
                  <img src={form.backdrop} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}
                    onError={e => { e.target.style.display="none"; }} />
                  <div style={{ position:"absolute", inset:0, background:"linear-gradient(to top, #0a0a0f, transparent)" }} />
                </div>
              ) : (
                <div style={{ height:80, background:"linear-gradient(135deg,#1a1a2e,#0f3460)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:28 }}>🎬</div>
              )}
              <div style={{ padding:"0 14px 14px", marginTop: form.backdrop ? -40 : 0, position:"relative" }}>
                <div style={{ display:"flex", gap:12, alignItems:"flex-end" }}>
                  {form.poster ? (
                    <img src={form.poster} alt="" style={{ width:60, height:90, objectFit:"cover", borderRadius:8, border:"2px solid rgba(255,255,255,0.1)", flexShrink:0 }}
                      onError={e => { e.target.style.display="none"; }} />
                  ) : (
                    <div style={{ width:60, height:90, borderRadius:8, background:"#1e1e2a", border:"2px solid rgba(255,255,255,0.1)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, flexShrink:0 }}>🎬</div>
                  )}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:"#fff", lineHeight:1.2, marginBottom:5 }}>
                      {form.title || "Movie Title"}
                    </div>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                      <span style={{ fontSize:9, fontWeight:800, background: form.type === "tv" ? "#1a6ef5" : "#e50914", color:"#fff", padding:"2px 7px", borderRadius:4 }}>
                        {form.type === "tv" ? "TV" : "Film"}
                      </span>
                      {form.featured && <span style={{ fontSize:9, fontWeight:800, background:"#f5a623", color:"#000", padding:"2px 7px", borderRadius:4 }}>FEATURED</span>}
                    </div>
                  </div>
                </div>
                <div style={{ marginTop:12, display:"flex", gap:8, flexWrap:"wrap" }}>
                  {[form.year, form.duration, form.language].filter(Boolean).map((v, i) => (
                    <span key={i} style={{ fontSize:11, color:"rgba(255,255,255,0.5)", background:"rgba(255,255,255,0.05)", padding:"2px 8px", borderRadius:50 }}>{v}</span>
                  ))}
                </div>
                {form.rating > 0 && (
                  <div style={{ marginTop:8, fontSize:13, fontWeight:700, color: parseFloat(form.rating) >= 7.5 ? "#21d07a" : parseFloat(form.rating) >= 5 ? "#d2a30e" : "#e54040" }}>
                    ★ {parseFloat(form.rating).toFixed(1)}
                  </div>
                )}
                {form.description && (
                  <p style={{ marginTop:10, fontSize:11, color:"rgba(255,255,255,0.4)", lineHeight:1.5, display:"-webkit-box", WebkitLineClamp:3, WebkitBoxOrient:"vertical", overflow:"hidden" }}>
                    {form.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Tips */}
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom:14 }}>
              <div className="adm-card__title-accent"/>💡 Image Tips
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {[
                ["Poster URL", "Use TMDB: https://image.tmdb.org/t/p/original/FILENAME.jpg"],
                ["Backdrop URL", "Use TMDB original for 4K quality backgrounds"],
                ["Aspect Ratio", "Posters: 2:3 · Backdrops: 16:9"],
              ].map(([t, d]) => (
                <div key={t} style={{ padding:"10px 12px", background:"rgba(255,255,255,0.03)", borderRadius:9, border:"1px solid rgba(255,255,255,0.07)" }}>
                  <div style={{ fontSize:11, fontWeight:700, color:"#f5a623", marginBottom:3 }}>{t}</div>
                  <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)", lineHeight:1.4 }}>{d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </AdminLayout>
  );
};

export default AdminAddMovie;
