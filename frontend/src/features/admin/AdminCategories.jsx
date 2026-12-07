import { useState, useEffect } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import ConfirmModal from "./ConfirmModal";
import api, { API_ORIGIN } from "../../shared/services/api";
import "./AdminCategories.css";

const DEFAULT_CATS = [
  { _id:"c1",  name:"Action",      slug:"action",      icon:"⚡", color:"#e50914", isActive:true },
  { _id:"c2",  name:"Adventure",   slug:"adventure",   icon:"🗺️", color:"#f5a623", isActive:true },
  { _id:"c3",  name:"Animation",   slug:"animation",   icon:"🎨", color:"#1a6ef5", isActive:true },
  { _id:"c4",  name:"Comedy",      slug:"comedy",      icon:"😂", color:"#f5a623", isActive:true },
  { _id:"c5",  name:"Crime",       slug:"crime",       icon:"🕵️", color:"#9333ea", isActive:true },
  { _id:"c6",  name:"Documentary", slug:"documentary", icon:"🎥", color:"#06b6d4", isActive:true },
  { _id:"c7",  name:"Drama",       slug:"drama",       icon:"🎭", color:"#e50914", isActive:true },
  { _id:"c8",  name:"Fantasy",     slug:"fantasy",     icon:"🧙", color:"#9333ea", isActive:true },
  { _id:"c9",  name:"History",     slug:"history",     icon:"📜", color:"#f5a623", isActive:true },
  { _id:"c10", name:"Horror",      slug:"horror",      icon:"👻", color:"#e50914", isActive:true },
  { _id:"c11", name:"Mystery",     slug:"mystery",     icon:"🔍", color:"#06b6d4", isActive:true },
  { _id:"c12", name:"Romance",     slug:"romance",     icon:"💕", color:"#e50914", isActive:true },
  { _id:"c13", name:"Sci-Fi",      slug:"sci-fi",      icon:"🚀", color:"#1a6ef5", isActive:true },
  { _id:"c14", name:"Superhero",   slug:"superhero",   icon:"🦸", color:"#e50914", isActive:true },
  { _id:"c15", name:"Thriller",    slug:"thriller",    icon:"🔪", color:"#9333ea", isActive:true },
  { _id:"c16", name:"War",         slug:"war",         icon:"⚔️", color:"#f5a623", isActive:false },
].map(c => ({ ...c, image: `/uploads/categories/${c.slug}.svg` }));

const EMPTY = { name:"", icon:"🎬", color:"#e50914", description:"", image:"", isActive:true };

/* Backend-hosted media (/uploads/…) needs the API origin in the browser */
const mediaSrc = (url) =>
  !url ? "" : (url.startsWith("/uploads/") ? `${API_ORIGIN}${url}` : url);

const CategoryFormModal = ({ open, initial, onClose, onSaved }) => {
  const [form, setForm]     = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => { setForm(initial ? { ...EMPTY, ...initial } : EMPTY); }, [initial, open]);
  if (!open) return null;

  const change = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  const uploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const r = await api.uploadImage(file);
      setForm(f => ({ ...f, image: r.url }));
      toast("Cover image uploaded!", "success");
    } catch (err) {
      toast(err.message || "Upload failed.", "error");
    } finally {
      setSaving(false);
      e.target.value = "";
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast("Name is required", "error");
    setSaving(true);
    try {
      let saved;
      if (initial?._id && /^[0-9a-f]{24}$/i.test(initial._id)) {
        const r = await api.updateCategory(initial._id, form);
        saved = r.category;
      } else {
        const r = await api.createCategory(form);
        saved = r.category;
      }
      onSaved(saved, !!initial);
      toast(initial ? "Category updated!" : "Category created!", "success");
      onClose();
    } catch (err) {
      toast(err.message || "Could not save category.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
        <ToastContainer />
        <div className="adm-modal__header">
          <div className="adm-modal__title">{initial ? "✏️ Edit Category" : "➕ New Category"}</div>
          <button className="adm-modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <form className="adm-form" onSubmit={submit}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Name *</label>
              <input name="name" value={form.name} onChange={change} className="adm-input" placeholder="e.g. Action" required />
            </div>
            <div className="adm-field">
              <label className="adm-label">Icon Emoji</label>
              <input name="icon" value={form.icon} onChange={change} className="adm-input" placeholder="⚡" />
            </div>
            <div className="adm-field">
              <label className="adm-label">Accent Color</label>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <input type="color" name="color" value={form.color} onChange={change}
                  style={{ width:44, height:38, background:"none", border:"none", cursor:"pointer" }} />
                <input name="color" value={form.color} onChange={change} className="adm-input" style={{ flex:1 }} />
              </div>
            </div>
            <div className="adm-field" style={{ display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
              <label className="adm-toggle" style={{ marginTop:16 }}>
                <div className={`adm-toggle__track ${form.isActive ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}>
                  <div className="adm-toggle__thumb" />
                </div>
                <span className="adm-toggle__label">Active</span>
              </label>
            </div>
            <div className="adm-field adm-field--full">
              <label className="adm-label">Description</label>
              <input name="description" value={form.description || ""} onChange={change} className="adm-input" placeholder="Short description" />
            </div>
            <div className="adm-field adm-field--full">
              <label className="adm-label">Cover Image</label>
              <div style={{ display:"flex", gap:8 }}>
                <input name="image" value={form.image || ""} onChange={change} className="adm-input"
                  placeholder="/uploads/categories/action.svg or https://…" />
                <label className="adm-btn adm-btn--secondary adm-btn--sm" style={{ cursor:"pointer", whiteSpace:"nowrap", display:"flex", alignItems:"center" }}>
                  {saving ? "Uploading…" : "📤 Upload"}
                  <input type="file" accept="image/*" onChange={uploadImage} style={{ display:"none" }} />
                </label>
              </div>
              {form.image && (
                <img src={mediaSrc(form.image)} alt="Cover preview"
                  onError={(e) => { e.currentTarget.style.opacity = 0.25; }}
                  style={{ width:"100%", height:74, objectFit:"cover", borderRadius:10, marginTop:8, border:"1px solid rgba(255,255,255,0.1)" }} />
              )}
            </div>
          </div>
          <div className="adm-modal__footer">
            <button type="button" className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {saving ? "Saving…" : initial ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AdminCategories = () => {
  const [cats,    setCats]    = useState(DEFAULT_CATS);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [delItem, setDelItem] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getCategories();
        if (r.categories?.length) setCats(r.categories);
      } catch {}
    })().finally(() => setLoading(false));
  }, []);

  const handleSaved = (saved, isEdit) => {
    if (isEdit) setCats(p => p.map(x => x._id === saved._id ? saved : x));
    else setCats(p => [...p, saved]);
  };

  const toggleActive = async (cat) => {
    const updated = { ...cat, isActive: !cat.isActive };
    try { await api.updateCategory(cat._id, { isActive: updated.isActive }); } catch {}
    setCats(p => p.map(x => x._id === cat._id ? updated : x));
    toast(`${cat.name} ${updated.isActive ? "activated" : "deactivated"}`, "success");
  };

  const handleDelete = async () => {
    if (!delItem) return;
    setDelBusy(true);
    try { await api.deleteCategory(delItem._id); } catch {}
    setCats(p => p.filter(x => x._id !== delItem._id));
    toast(`"${delItem.name}" deleted`, "success");
    setDelItem(null); setDelBusy(false);
  };

  return (
    <AdminLayout>
      <ToastContainer />
      <ConfirmModal open={!!delItem} title="Delete Category"
        message={`Delete "${delItem?.name}" category? Movies in this category will not be deleted.`}
        onConfirm={handleDelete} onCancel={() => setDelItem(null)} loading={delBusy} />
      <CategoryFormModal open={addOpen || !!editing} initial={editing}
        onClose={() => { setAddOpen(false); setEditing(null); }}
        onSaved={handleSaved} />

      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>🏷️ Category Management</h1>
          <p>{cats.length} categories · {cats.filter(c => c.isActive).length} active</p>
        </div>
        <button className="adm-btn adm-btn--primary" onClick={() => setAddOpen(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
          New Category
        </button>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(min(220px, 100%), 1fr))", gap:14 }}>
        {cats.map((cat, i) => (
          <div key={cat._id}
            className={`adm-cat-card ${cat.isActive ? "" : "adm-cat-card--off"}`}
            style={{ "--cat-color": cat.color, animationDelay: `${Math.min(i, 14) * 55}ms` }}>
            {/* Cover art banner */}
            <div className="adm-cat-card__banner">
              {cat.image ? (
                <img className="adm-cat-card__img" src={mediaSrc(cat.image)} alt=""
                  loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
              ) : (
                <div className="adm-cat-card__img adm-cat-card__img--fallback" />
              )}
              <div className="adm-cat-card__scrim" />
              {/* Category logo chip */}
              <div className="adm-cat-card__logo">{cat.icon}</div>
              <span className={`adm-badge ${cat.isActive ? "adm-badge--active" : "adm-badge--blocked"} adm-cat-card__status`}>
                {cat.isActive ? "ON" : "OFF"}
              </span>
            </div>

            <div className="adm-cat-card__body">
              <div className="adm-cat-card__name">{cat.name}</div>
              <div className="adm-cat-card__slug">/{cat.slug}</div>
              {cat.description && (
                <p className="adm-cat-card__desc">{cat.description}</p>
              )}
              <div className="adm-cat-card__actions">
                <button className="adm-btn adm-btn--secondary adm-btn--sm" style={{ flex:1 }} onClick={() => setEditing(cat)}>✏️</button>
                <button className={`adm-btn adm-btn--sm ${cat.isActive ? "adm-btn--danger" : "adm-btn--success"}`}
                  onClick={() => toggleActive(cat)} style={{ flex:1 }}>
                  {cat.isActive ? "⏸" : "▶"}
                </button>
                <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setDelItem(cat)}>🗑️</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
};

export default AdminCategories;
