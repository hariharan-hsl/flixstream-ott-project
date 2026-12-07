import { useState, useEffect } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import ConfirmModal from "./ConfirmModal";
import api from "../../shared/services/api";

const DEFAULT_PLANS = [
  {
    _id:"s1", name:"Basic", slug:"basic", price:149, annualPrice:99,
    color:"#f5a623", icon:"🎬", description:"Perfect for occasional viewers",
    isActive:true, isPopular:false, maxScreens:1, quality:"HD",
    features:[
      { text:"HD quality (720p)", included:true },
      { text:"1 screen at a time", included:true },
      { text:"10 GB downloads", included:true },
      { text:"Mobile & tablet", included:true },
      { text:"Ad-supported", included:true },
      { text:"Full HD / 4K", included:false },
      { text:"Ad-free experience", included:false },
    ],
  },
  {
    _id:"s2", name:"Standard", slug:"standard", price:499, annualPrice:349,
    color:"#1a6ef5", icon:"📺", description:"Great for families & couples",
    isActive:true, isPopular:false, maxScreens:2, quality:"Full HD",
    features:[
      { text:"Full HD (1080p)", included:true },
      { text:"2 screens at a time", included:true },
      { text:"25 GB downloads", included:true },
      { text:"All devices", included:true },
      { text:"Ad-free experience", included:true },
      { text:"4K Ultra HD", included:false },
      { text:"Dolby Audio", included:false },
    ],
  },
  {
    _id:"s3", name:"Premium", slug:"premium", price:699, annualPrice:499,
    color:"#21d07a", icon:"👑", description:"The ultimate streaming experience",
    isActive:true, isPopular:true, maxScreens:4, quality:"4K + HDR",
    features:[
      { text:"4K Ultra HD + HDR", included:true },
      { text:"4 screens at a time", included:true },
      { text:"Unlimited downloads", included:true },
      { text:"All devices", included:true },
      { text:"Ad-free experience", included:true },
      { text:"Dolby Atmos audio", included:true },
      { text:"Early access to content", included:true },
    ],
  },
];

const EMPTY_PLAN = { name:"", slug:"", price:0, annualPrice:0, color:"#e50914", icon:"🎬", description:"", isActive:true, isPopular:false, maxScreens:1, quality:"HD", features:[] };

const PlanFormModal = ({ open, initial, onClose, onSaved }) => {
  const [form,    setForm]    = useState(EMPTY_PLAN);
  const [saving,  setSaving]  = useState(false);
  const [featureInput, setFI] = useState({ text:"", included:true });
  const { toast, ToastContainer } = useToast();

  useEffect(() => { setForm(initial ? { ...EMPTY_PLAN, ...initial } : EMPTY_PLAN); }, [initial, open]);
  if (!open) return null;

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const addFeature = () => {
    if (!featureInput.text.trim()) return;
    setForm(f => ({ ...f, features: [...(f.features || []), { ...featureInput }] }));
    setFI({ text:"", included:true });
  };

  const removeFeature = (i) => setForm(f => ({ ...f, features: f.features.filter((_, j) => j !== i) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast("Plan name required", "error");
    setSaving(true);
    try {
      const payload = { ...form, slug: form.slug || form.name.toLowerCase().replace(/\s+/g, "-"), price: Number(form.price), annualPrice: Number(form.annualPrice) };
      let saved;
      if (initial?._id && /^[0-9a-f]{24}$/i.test(initial._id)) {
        const r = await api.updateSubscription(initial._id, payload);
        saved = r.subscription;
      } else {
        const r = await api.createSubscription(payload);
        saved = r.subscription;
      }
      onSaved(saved, !!initial);
      toast(initial ? "Plan updated!" : "Plan created!", "success");
      onClose();
    } catch (err) {
      toast(err.message || "Could not save plan.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal" onClick={e => e.stopPropagation()}>
        <ToastContainer />
        <div className="adm-modal__header">
          <div className="adm-modal__title">{initial ? "✏️ Edit Plan" : "➕ Create Plan"}</div>
          <button className="adm-modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <form className="adm-form" onSubmit={submit}>
          <div className="adm-form-grid">
            <div className="adm-field"><label className="adm-label">Plan Name *</label>
              <input name="name" value={form.name} onChange={change} className="adm-input" placeholder="e.g. Premium" required /></div>
            <div className="adm-field"><label className="adm-label">Icon Emoji</label>
              <input name="icon" value={form.icon} onChange={change} className="adm-input" placeholder="👑" /></div>
            <div className="adm-field"><label className="adm-label">Monthly Price (₹)</label>
              <input type="number" name="price" value={form.price} onChange={change} className="adm-input" min="0" /></div>
            <div className="adm-field"><label className="adm-label">Annual Price (₹/mo)</label>
              <input type="number" name="annualPrice" value={form.annualPrice} onChange={change} className="adm-input" min="0" /></div>
            <div className="adm-field"><label className="adm-label">Accent Color</label>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <input type="color" name="color" value={form.color} onChange={change} style={{ width:44, height:38, background:"none", border:"none", cursor:"pointer" }} />
                <input name="color" value={form.color} onChange={change} className="adm-input" style={{ flex:1 }} />
              </div>
            </div>
            <div className="adm-field"><label className="adm-label">Quality</label>
              <input name="quality" value={form.quality} onChange={change} className="adm-input" placeholder="e.g. 4K + HDR" /></div>
            <div className="adm-field"><label className="adm-label">Max Screens</label>
              <input type="number" name="maxScreens" value={form.maxScreens} onChange={change} className="adm-input" min="1" max="10" /></div>
            <div className="adm-field" style={{ display:"flex", flexDirection:"column", justifyContent:"flex-end", gap:10 }}>
              <label className="adm-toggle">
                <div className={`adm-toggle__track ${form.isPopular ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setForm(f => ({ ...f, isPopular: !f.isPopular }))}>
                  <div className="adm-toggle__thumb" /></div>
                <span className="adm-toggle__label">Most Popular badge</span>
              </label>
              <label className="adm-toggle">
                <div className={`adm-toggle__track ${form.isActive ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}>
                  <div className="adm-toggle__thumb" /></div>
                <span className="adm-toggle__label">Active</span>
              </label>
            </div>
            <div className="adm-field adm-field--full"><label className="adm-label">Description</label>
              <input name="description" value={form.description} onChange={change} className="adm-input" placeholder="Short description" /></div>
          </div>

          {/* Features */}
          <div className="adm-field">
            <label className="adm-label">Features</label>
            <div style={{ display:"flex", gap:8, marginBottom:8 }}>
              <input value={featureInput.text} onChange={e => setFI(f => ({ ...f, text: e.target.value }))}
                className="adm-input" placeholder="Feature text..." style={{ flex:1 }} />
              <label className="adm-toggle" style={{ flexShrink:0 }}>
                <div className={`adm-toggle__track ${featureInput.included ? "adm-toggle__track--on" : ""}`}
                  onClick={() => setFI(f => ({ ...f, included: !f.included }))}>
                  <div className="adm-toggle__thumb" /></div>
                <span className="adm-toggle__label" style={{ fontSize:12 }}>{featureInput.included ? "✅" : "❌"}</span>
              </label>
              <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={addFeature}>Add</button>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {(form.features || []).map((f, i) => (
                <div key={i} style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", background:"rgba(255,255,255,0.03)", borderRadius:8, border:"1px solid rgba(255,255,255,0.07)" }}>
                  <span style={{ fontSize:14 }}>{f.included ? "✅" : "❌"}</span>
                  <span style={{ flex:1, fontSize:13, color: f.included ? "#fff" : "rgba(255,255,255,0.4)" }}>{f.text}</span>
                  <button type="button" onClick={() => removeFeature(i)} style={{ background:"none", border:"none", color:"#e54040", cursor:"pointer", fontSize:16 }}>✕</button>
                </div>
              ))}
            </div>
          </div>

          <div className="adm-modal__footer">
            <button type="button" className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {saving ? "Saving…" : initial ? "Update Plan" : "Create Plan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AdminSubscriptions = () => {
  const [plans,   setPlans]   = useState(DEFAULT_PLANS);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [delItem, setDelItem] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getSubscriptions();
        if (r.subscriptions?.length) setPlans(r.subscriptions);
      } catch {}
    })().finally(() => setLoading(false));
  }, []);

  const handleSaved = (saved, isEdit) => {
    if (isEdit) setPlans(p => p.map(x => x._id === saved._id ? saved : x));
    else        setPlans(p => [...p, saved]);
  };

  const toggleActive = async (plan) => {
    const updated = { ...plan, isActive: !plan.isActive };
    try { await api.updateSubscription(plan._id, { isActive: updated.isActive }); } catch {}
    setPlans(p => p.map(x => x._id === plan._id ? updated : x));
    toast(`${plan.name} ${updated.isActive ? "activated" : "deactivated"}`, "success");
  };

  const handleDelete = async () => {
    if (!delItem) return;
    setDelBusy(true);
    try { await api.deleteSubscription(delItem._id); } catch {}
    setPlans(p => p.filter(x => x._id !== delItem._id));
    toast(`${delItem.name} plan deleted`, "success");
    setDelItem(null); setDelBusy(false);
  };

  return (
    <AdminLayout>
      <ToastContainer />
      <ConfirmModal open={!!delItem} title="Delete Plan"
        message={`Delete "${delItem?.name}" plan? Users on this plan will keep their current access until renewal.`}
        onConfirm={handleDelete} onCancel={() => setDelItem(null)} loading={delBusy} />
      <PlanFormModal open={addOpen || !!editing} initial={editing}
        onClose={() => { setAddOpen(false); setEditing(null); }}
        onSaved={handleSaved} />

      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>💎 Subscription Plans</h1>
          <p>Manage pricing plans and features</p>
        </div>
        <button className="adm-btn adm-btn--primary" onClick={() => setAddOpen(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
          New Plan
        </button>
      </div>

      {/* Plan Cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(min(300px, 100%), 1fr))", gap:20 }}>
        {plans.map(plan => (
          <div key={plan._id}
            style={{ background:"var(--adm-card)", border:`1.5px solid ${plan.isActive ? plan.color + "55" : "rgba(255,255,255,0.07)"}`, borderRadius:18, overflow:"hidden", opacity: plan.isActive ? 1 : 0.6, transition:"all 0.3s" }}>
            {/* Header */}
            <div style={{ padding:"22px 22px 16px", borderBottom:"1px solid rgba(255,255,255,0.07)", background: plan.isActive ? `color-mix(in srgb, ${plan.color} 8%, transparent)` : "transparent" }}>
              <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:14 }}>
                <div>
                  <span style={{ fontSize:28 }}>{plan.icon}</span>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:6 }}>
                    <h3 style={{ fontSize:20, fontWeight:900, color: plan.color }}>{plan.name}</h3>
                    {plan.isPopular && (
                      <span style={{ fontSize:9, fontWeight:900, background: plan.color, color:"#000", padding:"2px 7px", borderRadius:50, letterSpacing:1 }}>POPULAR</span>
                    )}
                  </div>
                  <p style={{ fontSize:12, color:"rgba(255,255,255,0.4)", marginTop:3 }}>{plan.description}</p>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:28, fontWeight:900, color:"#fff" }}>₹{plan.price}</div>
                  <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)" }}>per month</div>
                  {plan.annualPrice > 0 && (
                    <div style={{ fontSize:11, color: plan.color, marginTop:3 }}>₹{plan.annualPrice}/mo annual</div>
                  )}
                </div>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <span style={{ fontSize:11, background:"rgba(255,255,255,0.08)", padding:"3px 10px", borderRadius:50, color:"rgba(255,255,255,0.6)" }}>📺 {plan.quality}</span>
                <span style={{ fontSize:11, background:"rgba(255,255,255,0.08)", padding:"3px 10px", borderRadius:50, color:"rgba(255,255,255,0.6)" }}>📱 {plan.maxScreens} screen{plan.maxScreens > 1 ? "s" : ""}</span>
                <span className={`adm-badge ${plan.isActive ? "adm-badge--active" : "adm-badge--blocked"}`}>{plan.isActive ? "Active" : "Inactive"}</span>
              </div>
            </div>

            {/* Features */}
            <div style={{ padding:"16px 22px" }}>
              {(plan.features || []).slice(0, 5).map((f, i) => (
                <div key={i} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:7, fontSize:12 }}>
                  <span style={{ color: f.included ? "#21d07a" : "rgba(255,255,255,0.3)", flexShrink:0 }}>{f.included ? "✓" : "✕"}</span>
                  <span style={{ color: f.included ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.3)" }}>{f.text}</span>
                </div>
              ))}
              {(plan.features || []).length > 5 && (
                <div style={{ fontSize:11, color:"rgba(255,255,255,0.3)", marginTop:4 }}>+{plan.features.length - 5} more features</div>
              )}
            </div>

            {/* Actions */}
            <div style={{ padding:"0 22px 20px", display:"flex", gap:8 }}>
              <button className="adm-btn adm-btn--secondary adm-btn--sm" style={{ flex:1 }} onClick={() => setEditing(plan)}>✏️ Edit</button>
              <button className={`adm-btn adm-btn--sm ${plan.isActive ? "adm-btn--danger" : "adm-btn--success"}`}
                onClick={() => toggleActive(plan)}>
                {plan.isActive ? "⏸ Deactivate" : "▶ Activate"}
              </button>
              <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setDelItem(plan)}>🗑️</button>
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
};

export default AdminSubscriptions;
