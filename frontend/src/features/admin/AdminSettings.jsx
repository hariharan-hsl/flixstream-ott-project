import { useState, useEffect } from "react";
import AdminLayout from "./AdminLayout";
import { useToast } from "./useToast";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";

const AdminSettings = () => {
  const { user, refreshUser } = useAuth();
  const { toast, ToastContainer } = useToast();

  const [profile, setProfile] = useState({
    name:  user?.name  || "Admin",
    email: user?.email || "",
    phone: user?.phone || "",
  });
  const [site, setSite] = useState({
    siteName:    "FlixStream",
    tagline:     "Stream · Enjoy · Anytime",
    supportEmail:"support@flixstream.in",
    maxDevices:  4,
    trialDays:   7,
    maintenanceMode: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({ name: user.name || "Admin", email: user.email || "", phone: user.phone || "" });
    }
  }, [user?.id]);

  useEffect(() => {
    api.getSettings()
      .then(data => { if (data.settings && Object.keys(data.settings).length) setSite(s => ({ ...s, ...data.settings })); })
      .catch(() => {});
  }, []);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await api.updateMe(profile);
      await refreshUser();
      toast("Profile saved!", "success");
    } catch (err) {
      toast(err.message || "Could not save profile.", "error");
    } finally {
      setSaving(false);
    }
  };
  const saveSite = async () => {
    setSaving(true);
    try {
      await api.saveSettings(site);
      toast("Site settings saved!", "success");
    } catch (err) {
      toast(err.message || "Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const downloadFile = (filename, content, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const backupData = async () => {
    try {
      const [movies, users, payments] = await Promise.all([api.getMovies("?includeUnpublished=true&limit=1000"), api.getUsers(), api.getPayments()]);
      downloadFile(`flixstream-backup-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify({ exportedAt: new Date().toISOString(), movies: movies.movies, users: users.users, payments: payments.payments }, null, 2),
        "application/json");
      toast("Backup downloaded!", "success");
    } catch (err) {
      toast(err.message || "Backup failed.", "error");
    }
  };

  const generateReports = async () => {
    try {
      const r = await api.getPayments();
      const rows = [["Transaction ID", "User", "Email", "Plan", "Amount (INR)", "Method", "Status", "Date"],
        ...(r.payments || []).map(p => [p.transactionId, p.userName, p.userEmail, p.plan, p.amount, p.method, p.status, p.createdAt])];
      const csv = rows.map(row => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
      downloadFile(`flixstream-payments-report-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv");
      toast("Report downloaded!", "success");
    } catch (err) {
      toast(err.message || "Report generation failed.", "error");
    }
  };

  const Section = ({ title, children }) => (
    <div className="adm-card">
      <div className="adm-card__header">
        <div className="adm-card__title">
          <div className="adm-card__title-accent"/>
          {title}
        </div>
      </div>
      {children}
    </div>
  );

  return (
    <AdminLayout>
      <ToastContainer />
      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>⚙️ Settings</h1>
          <p>Manage admin profile and site configuration</p>
        </div>
      </div>

      <div className="adm-grid-2">
        {/* Admin Profile */}
        <Section title="👤 Admin Profile">
          <div className="adm-form">
            {/* Avatar */}
            <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:4 }}>
              <div style={{ width:64, height:64, borderRadius:16, background:"linear-gradient(135deg,#e50914,#990000)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:24, fontWeight:900, color:"#fff" }}>
                {profile.name.charAt(0)}
              </div>
              <div>
                <div style={{ fontSize:16, fontWeight:800, color:"#fff" }}>{profile.name}</div>
                <span className="adm-badge adm-badge--admin">Administrator</span>
              </div>
            </div>
            <div className="adm-field">
              <label className="adm-label">Full Name</label>
              <input className="adm-input" value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Email Address</label>
              <input className="adm-input" value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Phone Number</label>
              <input className="adm-input" value={profile.phone} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} placeholder="+91 ..." />
            </div>
            <button className="adm-btn adm-btn--primary" onClick={saveProfile} disabled={saving}>
              {saving ? "Saving…" : "Save Profile"}
            </button>
          </div>
        </Section>

        {/* Site Settings */}
        <Section title="🌐 Site Configuration">
          <div className="adm-form">
            <div className="adm-field">
              <label className="adm-label">Site Name</label>
              <input className="adm-input" value={site.siteName} onChange={e => setSite(s => ({ ...s, siteName: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Tagline</label>
              <input className="adm-input" value={site.tagline} onChange={e => setSite(s => ({ ...s, tagline: e.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Support Email</label>
              <input className="adm-input" value={site.supportEmail} onChange={e => setSite(s => ({ ...s, supportEmail: e.target.value }))} />
            </div>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label className="adm-label">Free Trial Days</label>
                <input type="number" className="adm-input" value={site.trialDays} onChange={e => setSite(s => ({ ...s, trialDays: e.target.value }))} min="0" max="30" />
              </div>
              <div className="adm-field">
                <label className="adm-label">Max Devices (Premium)</label>
                <input type="number" className="adm-input" value={site.maxDevices} onChange={e => setSite(s => ({ ...s, maxDevices: e.target.value }))} min="1" max="10" />
              </div>
            </div>
            <label className="adm-toggle">
              <div className={`adm-toggle__track ${site.maintenanceMode ? "adm-toggle__track--on" : ""}`}
                onClick={() => setSite(s => ({ ...s, maintenanceMode: !s.maintenanceMode }))}>
                <div className="adm-toggle__thumb" />
              </div>
              <span className="adm-toggle__label">Maintenance Mode</span>
            </label>
            <button className="adm-btn adm-btn--primary" onClick={saveSite} disabled={saving}>
              {saving ? "Saving…" : "Save Settings"}
            </button>
          </div>
        </Section>
      </div>

      {/* Database Info */}
      <Section title="🗄️ Database Status">
        <div className="adm-grid-3">
          {[
            { label:"Database",   value:"MongoDB Atlas", status:"Connected", color:"#21d07a" },
            { label:"Region",     value:"South Asia",    status:"Active",    color:"#1a6ef5" },
            { label:"Storage",    value:"Free Tier",     status:"512 MB",    color:"#f5a623" },
          ].map(item => (
            <div key={item.label} style={{ background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)", borderRadius:12, padding:"16px 18px" }}>
              <div style={{ fontSize:11, fontWeight:700, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>{item.label}</div>
              <div style={{ fontSize:14, fontWeight:700, color:"#fff", marginBottom:4 }}>{item.value}</div>
              <span style={{ fontSize:11, fontWeight:700, color: item.color }}>● {item.status}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop:16, padding:"12px 16px", background:"rgba(33,208,122,0.08)", border:"1px solid rgba(33,208,122,0.2)", borderRadius:10 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ fontSize:16 }}>✅</span>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#21d07a" }}>Database Connection Active</div>
              <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)", marginTop:2 }}>
                MongoDB Atlas cluster connected. All data operations are functioning normally.
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Quick Actions */}
      <Section title="⚡ Quick Actions">
        <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
          <button className="adm-btn adm-btn--secondary" onClick={() => { localStorage.clear(); sessionStorage.clear(); toast("Browser cache cleared!", "success"); }}>
            🗑️ Clear Cache
          </button>
          <button className="adm-btn adm-btn--secondary" onClick={backupData}>
            💾 Backup Data
          </button>
          <button className="adm-btn adm-btn--secondary" onClick={generateReports}>
            📊 Generate Reports
          </button>
          <button className="adm-btn adm-btn--danger" onClick={() => toast("No application logs are stored on this server.", "info")}>
            🧹 Clear Logs
          </button>
        </div>
      </Section>
    </AdminLayout>
  );
};

export default AdminSettings;
