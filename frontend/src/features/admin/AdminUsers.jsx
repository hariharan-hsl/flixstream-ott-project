import { useState, useEffect } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import ConfirmModal from "./ConfirmModal";
import api from "../../shared/services/api";
import ProfileAvatar from "../../shared/components/ProfileAvatar";

const PLAN_COLOR = { premium:"#21d07a", standard:"#1a6ef5", basic:"#f5a623" };

const UserDetailModal = ({ user, onClose, onUpdate }) => {
  const [form,    setForm]    = useState({});
  const [saving,  setSaving]  = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => { if (user) setForm({ name: user.name, email: user.email, phone: user.phone || "", plan: user.plan, role: user.role }); }, [user]);
  if (!user) return null;

  const save = async () => {
    setSaving(true);
    try {
      const r = await api.updateUser(user._id, form);
      onUpdate(r.user || { ...user, ...form });
      toast("User updated!", "success");
      onClose();
    } catch (err) {
      toast(err.message || "Could not update user.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal" onClick={e => e.stopPropagation()}>
        <ToastContainer />
        <div className="adm-modal__header">
          <div className="adm-modal__title">👤 Edit User</div>
          <button className="adm-modal__close" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Avatar */}
        <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:24, padding:"16px", background:"rgba(255,255,255,0.03)", borderRadius:12, border:"1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ width:56, height:56, borderRadius:14, background:"linear-gradient(135deg,#e50914,#990000)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, fontWeight:900, color:"#fff", flexShrink:0 }}>
            {user.name?.charAt(0)}
          </div>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:"#fff", marginBottom:3 }}>{user.name}</div>
            <div style={{ fontSize:12, color:"rgba(255,255,255,0.4)" }}>{user.email}</div>
            <div style={{ marginTop:5, display:"flex", gap:6 }}>
              <span className={`adm-badge adm-badge--${user.plan}`}>{user.plan}</span>
              <span className={`adm-badge adm-badge--${user.role}`}>{user.role}</span>
              {user.isBlocked && <span className="adm-badge adm-badge--blocked">Blocked</span>}
            </div>
          </div>
        </div>

        <div className="adm-form">
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Full Name</label>
              <input className="adm-input" value={form.name || ""} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Email</label>
              <input className="adm-input" value={form.email || ""} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Phone</label>
              <input className="adm-input" value={form.phone || ""} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Plan</label>
              <select className="adm-select" value={form.plan || "basic"} onChange={e => setForm(f => ({ ...f, plan: e.target.value }))}>
                <option value="basic">Basic</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Role</label>
              <select className="adm-select" value={form.role || "user"} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="adm-field" style={{ display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
              <label className="adm-label">Joined</label>
              <div style={{ padding:"11px 14px", background:"rgba(255,255,255,0.03)", borderRadius:10, border:"1px solid rgba(255,255,255,0.07)", color:"rgba(255,255,255,0.4)", fontSize:13 }}>
                {new Date(user.joinedAt || user.createdAt).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" })}
              </div>
            </div>
          </div>
        </div>

        <div className="adm-modal__footer">
          <button className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
          <button className="adm-btn adm-btn--primary" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
};

const AdminUsers = () => {
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState("");
  const [planF,   setPlanF]   = useState("");
  const [roleF,   setRoleF]   = useState("");
  const [editing, setEditing] = useState(null);
  const [delItem, setDelItem] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getUsers();
        setUsers(r.users || []);
      } catch (err) {
        toast(err.message || "Could not load users from the server.", "error");
      }
    })().finally(() => setLoading(false));
  }, []);

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    if (search && !u.name?.toLowerCase().includes(q) && !u.email?.toLowerCase().includes(q)) return false;
    if (planF && u.plan !== planF) return false;
    if (roleF && u.role !== roleF) return false;
    return true;
  });

  const toggleBlock = async (u) => {
    try {
      const r = await api.updateUser(u._id, { isBlocked: !u.isBlocked });
      const updated = r.user || { ...u, isBlocked: !u.isBlocked };
      setUsers(prev => prev.map(x => x._id === u._id ? updated : x));
      toast(`${u.name} ${updated.isBlocked ? "blocked" : "unblocked"}`, updated.isBlocked ? "error" : "success");
    } catch (err) {
      toast(err.message || "Could not update user status.", "error");
    }
  };

  const handleDelete = async () => {
    if (!delItem) return;
    setDelBusy(true);
    try {
      await api.deleteUser(delItem._id);
      setUsers(prev => prev.filter(x => x._id !== delItem._id));
      toast(`${delItem.name} deleted`, "success");
      setDelItem(null);
    } catch (err) {
      toast(err.message || "Could not delete user.", "error");
    } finally {
      setDelBusy(false);
    }
  };

  const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" });

  return (
    <AdminLayout>
      <ToastContainer />
      <ConfirmModal open={!!delItem} title="Delete User"
        message={`Permanently delete "${delItem?.name}"? All their data will be removed.`}
        onConfirm={handleDelete} onCancel={() => setDelItem(null)} loading={delBusy} />
      <UserDetailModal user={editing} onClose={() => setEditing(null)}
        onUpdate={upd => setUsers(prev => prev.map(u => u._id === upd._id ? upd : u))} />

      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>👥 User Management</h1>
          <p>{filtered.length} of {users.length} users</p>
        </div>
        {/* Stats chips */}
        <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
          {["premium","standard","basic"].map(p => (
            <div key={p} style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:10, padding:"8px 14px", textAlign:"center" }}>
              <div style={{ fontSize:16, fontWeight:900, color: PLAN_COLOR[p] }}>{users.filter(u => u.plan === p).length}</div>
              <div style={{ fontSize:10, fontWeight:700, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:1 }}>{p}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="adm-filter-row">
        <div className="adm-search" style={{ flex:1, maxWidth:360 }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch("")} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.4)", cursor:"pointer" }}>✕</button>}
        </div>
        <select className="adm-select" value={planF} onChange={e => setPlanF(e.target.value)}>
          <option value="">All Plans</option>
          <option value="premium">Premium</option>
          <option value="standard">Standard</option>
          <option value="basic">Basic</option>
        </select>
        <select className="adm-select" value={roleF} onChange={e => setRoleF(e.target.value)}>
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="user">User</option>
        </select>
      </div>

      {loading ? (
        <div className="adm-card">
          {Array(5).fill(0).map((_, i) => (
            <div key={i} style={{ display:"flex", gap:12, padding:"14px 0", borderBottom:"1px solid rgba(255,255,255,0.05)" }}>
              <div className="adm-skeleton" style={{ width:40, height:40, borderRadius:10, flexShrink:0 }} />
              <div style={{ flex:1 }}>
                <div className="adm-skeleton" style={{ height:12, marginBottom:7, width:"40%" }} />
                <div className="adm-skeleton" style={{ height:10, width:"60%" }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
        <div className="adm-card adm-users-table">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>User</th><th>Role</th><th>Plan</th>
                  <th>Status</th><th>Joined</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign:"center", padding:40, color:"rgba(255,255,255,0.3)" }}>No users found</td></tr>
                ) : filtered.map(u => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <div style={{ width:36, height:36, borderRadius:9, background:"linear-gradient(135deg,#e50914,#990000)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:900, color:"#fff", flexShrink:0 }}>
                          {u.name?.charAt(0)}
                        </div>
                        <div>
                          <strong>{u.name}</strong>
                          <div style={{ fontSize:11, color:"rgba(255,255,255,0.35)", marginTop:1 }}>{u.email}</div>
                          {u.phone && <div style={{ fontSize:11, color:"rgba(255,255,255,0.3)" }}>{u.phone}</div>}
                        </div>
                      </div>
                    </td>
                    <td><span className={`adm-badge adm-badge--${u.role}`}>{u.role}</span></td>
                    <td><span className={`adm-badge adm-badge--${u.plan}`}>{u.plan}</span></td>
                    <td>
                      {u.isBlocked
                        ? <span className="adm-badge adm-badge--blocked">Blocked</span>
                        : <span className="adm-badge adm-badge--active">Active</span>}
                    </td>
                    <td>{fmtDate(u.joinedAt || u.createdAt)}</td>
                    <td>
                      <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditing(u)}>✏️ Edit</button>
                        <button className={`adm-btn adm-btn--sm ${u.isBlocked ? "adm-btn--success" : "adm-btn--danger"}`}
                          onClick={() => toggleBlock(u)}>
                          {u.isBlocked ? "✅ Unblock" : "🚫 Block"}
                        </button>
                        <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setDelItem(u)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="adm-user-cards">
          {filtered.length === 0 ? (
            <div className="adm-user-cards__empty">No users found</div>
          ) : filtered.map(u => (
            <div key={u._id} className={`adm-user-card ${u.isBlocked ? "adm-user-card--blocked" : ""}`}>
              <div className="adm-user-card__head">
                <div className="adm-user-card__avatar"><ProfileAvatar value={u.avatar} name={u.name} animated /></div>
                <div className="adm-user-card__id">
                  <strong>{u.name}</strong>
                  <span>{u.email}</span>
                  {u.phone && <span>{u.phone}</span>}
                </div>
                <span className={`adm-badge adm-badge--${u.role}`}>{u.role}</span>
              </div>
              <div className="adm-user-card__meta">
                <span className="adm-user-card__meta-item">
                  Plan <span className={`adm-badge adm-badge--${u.plan}`}>{u.plan}</span>
                </span>
                <span className="adm-user-card__meta-item">
                  Status {u.isBlocked
                    ? <span className="adm-badge adm-badge--blocked">Blocked</span>
                    : <span className="adm-badge adm-badge--active">Active</span>}
                </span>
                <span className="adm-user-card__meta-item">
                  Joined <strong>{fmtDate(u.joinedAt || u.createdAt)}</strong>
                </span>
              </div>
              <div className="adm-user-card__actions">
                <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditing(u)}>✏️ Edit</button>
                <button className={`adm-btn adm-btn--sm ${u.isBlocked ? "adm-btn--success" : "adm-btn--danger"}`}
                  onClick={() => toggleBlock(u)}>
                  {u.isBlocked ? "✅ Unblock" : "🚫 Block"}
                </button>
                <button className="adm-btn adm-btn--danger adm-btn--sm adm-user-card__del" onClick={() => setDelItem(u)} aria-label="Delete user">🗑️</button>
              </div>
            </div>
          ))}
        </div>
        </>
      )}
    </AdminLayout>
  );
};

export default AdminUsers;
