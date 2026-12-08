import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";
import FlixLogo from "../../shared/components/FlixLogo";
import ProfileAvatar from "../../shared/components/ProfileAvatar";
import "./Profile.css";

const PLAN_INFO = {
  basic:    { label: "Basic",    color: "#f5a623", icon: "🎬", price: "₹149/mo" },
  standard: { label: "Standard", color: "#1a6ef5", icon: "📺", price: "₹499/mo" },
  premium:  { label: "Premium",  color: "#21d07a", icon: "👑", price: "₹699/mo" },
};

const Profile = () => {
  const { user, signOut, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [payments, setPayments] = useState([]);
  const [showPwdForm, setShowPwdForm] = useState(false);
  const [showPhoneForm, setShowPhoneForm] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [phoneVal, setPhoneVal] = useState("");
  const [pwdErr, setPwdErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setPhoneVal(user.phone || "");
    api.paymentHistory()
      .then(data => setPayments(data.payments || []))
      .catch(() => setPayments([]));
  }, [user?.id]);

  if (!user) {
    return (
      <div className="profile-redirect">
        <p>Please sign in to view your profile.</p>
        <Link to="/signin" className="profile-redirect__btn">Sign In</Link>
      </div>
    );
  }

  const plan = PLAN_INFO[user.plan] || PLAN_INFO.basic;

  const handleSignOut = async () => { await signOut(); navigate("/"); };

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
  const expiryText = user.subscriptionExpiresAt
    ? (user.subscriptionStatus === "active"
        ? `Active · Renews on ${fmtDate(user.subscriptionExpiresAt)}`
        : `Expired on ${fmtDate(user.subscriptionExpiresAt)}`)
    : null;

  const submitPassword = async () => {
    setPwdErr("");
    if (!pwdForm.currentPassword) return setPwdErr("Current password is required.");
    if (pwdForm.newPassword.length < 8) return setPwdErr("New password must be at least 8 characters.");
    if (pwdForm.newPassword !== pwdForm.confirm) return setPwdErr("New passwords do not match.");
    setBusy(true);
    try {
      await api.changePassword({ currentPassword: pwdForm.currentPassword, newPassword: pwdForm.newPassword });
      toast.success("Password changed successfully.");
      setPwdForm({ currentPassword: "", newPassword: "", confirm: "" });
      setShowPwdForm(false);
    } catch (err) {
      setPwdErr(err.message);
      toast.error(err.message);
    } finally { setBusy(false); }
  };

  const submitPhone = async () => {
    setBusy(true);
    try {
      await api.updateMe({ phone: phoneVal.trim() });
      await refreshUser();
      toast.success("Phone number updated.");
      setShowPhoneForm(false);
    } catch (err) {
      toast.error(err.message);
    } finally { setBusy(false); }
  };

  const TABS = [
    { id: "overview",  label: "Overview",     icon: "👤" },
    { id: "plan",      label: "My Plan",       icon: "💎" },
    { id: "security",  label: "Security",      icon: "🔒" },
  ];

  return (
    <div className="profile-page">
      <div className="profile-bg">
        <div className="profile-bg__glow" />
        <div className="profile-bg__grid" />
      </div>

      {/* Top bar */}
      <div className="profile-topbar">
        <FlixLogo size="md" linkTo="/" />
        <Link to="/" className="profile-topbar__back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 5l-7 7 7 7"/>
          </svg>
          Back to Home
        </Link>
      </div>

      <div className="profile-inner">
        {/* Sidebar */}
        <aside className="profile-sidebar">
          {/* Avatar */}
          <div className="profile-sidebar__user">
            <div className="profile-sidebar__avatar">
              <ProfileAvatar value={user.avatar} name={user.name} animated />
            </div>
            <div className="profile-sidebar__info">
              <h2 className="profile-sidebar__name">{user.name}</h2>
              <p className="profile-sidebar__email">{user.email}</p>
              <span className="profile-sidebar__plan-badge" style={{ background: plan.color }}>
                {plan.icon} {plan.label}
              </span>
            </div>
          </div>

          {/* Tabs */}
          <nav className="profile-sidebar__nav">
            {TABS.map(t => (
              <button key={t.id}
                className={`profile-sidebar__nav-item ${activeTab === t.id ? "active" : ""}`}
                onClick={() => setActiveTab(t.id)}>
                <span className="profile-sidebar__nav-icon">{t.icon}</span>
                {t.label}
              </button>
            ))}
            <Link to="/pricing" className="profile-sidebar__nav-item profile-sidebar__nav-item--pricing">
              <span className="profile-sidebar__nav-icon">💎</span>
              Upgrade Plan
            </Link>
            <button className="profile-sidebar__nav-item profile-sidebar__nav-item--signout"
              onClick={handleSignOut}>
              <span className="profile-sidebar__nav-icon">🚪</span>
              Sign Out
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="profile-main">

          {/* ── Overview ── */}
          {activeTab === "overview" && (
            <div className="profile-section">
              <h1 className="profile-section__title">My Profile</h1>

              <div className="profile-info-grid">
                {[
                  { label: "Full Name",    value: user.name,     icon: "👤" },
                  { label: "Email",        value: user.email,    icon: "📧" },
                  { label: "Phone",        value: user.phone || "Not provided", icon: "📱" },
                  { label: "Member Since", value: user.joinedAt, icon: "📅" },
                  { label: "Role",         value: user.role === "admin" ? "Administrator" : "Member", icon: "🏷️" },
                  { label: "Plan",         value: plan.label,    icon: plan.icon },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="profile-info-card">
                    <span className="profile-info-card__icon">{icon}</span>
                    <div className="profile-info-card__content">
                      <span className="profile-info-card__label">{label}</span>
                      <span className="profile-info-card__value">{value}</span>
                    </div>
                  </div>
                ))}
              </div>

              {user.role === "admin" && (
                <div className="profile-admin-banner">
                  <div className="profile-admin-banner__icon">⭐</div>
                  <div>
                    <h3>Admin Account</h3>
                    <p>You have administrator privileges on FlixStream.</p>
                  </div>
                  <Link to="/admin" className="profile-admin-banner__btn">
                    Admin Dashboard →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* ── Plan ── */}
          {activeTab === "plan" && (
            <div className="profile-section">
              <h1 className="profile-section__title">My Subscription</h1>
              <div className="profile-plan-card" style={{ "--plan-color": plan.color }}>
                <div className="profile-plan-card__icon">{plan.icon}</div>
                <div className="profile-plan-card__info">
                  <h2 style={{ color: plan.color }}>{plan.label} Plan</h2>
                  <p className="profile-plan-card__price">{plan.price}</p>
                  <p className="profile-plan-card__status">
                    <span className="profile-plan-status-dot" /> {expiryText || "Active Subscription"}
                  </p>
                  {expiryText && (
                    <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                      Plan expiry: {fmtDate(user.subscriptionExpiresAt)}
                    </p>
                  )}
                </div>
                <Link to="/pricing" className="profile-plan-card__change">
                  Change Plan
                </Link>
              </div>

              <div className="profile-plan-features">
                <h3>Your plan includes:</h3>
                {user.plan === "basic" && (
                  <ul>
                    <li>✅ HD quality streaming (720p)</li>
                    <li>✅ 1 screen at a time</li>
                    <li>✅ 10 GB offline downloads</li>
                    <li>✅ Mobile & tablet access</li>
                    <li>❌ Full HD / 4K</li>
                    <li>❌ Ad-free experience</li>
                  </ul>
                )}
                {user.plan === "standard" && (
                  <ul>
                    <li>✅ Full HD streaming (1080p)</li>
                    <li>✅ 2 screens simultaneously</li>
                    <li>✅ 25 GB offline downloads</li>
                    <li>✅ All devices</li>
                    <li>✅ Ad-free experience</li>
                    <li>❌ 4K Ultra HD</li>
                  </ul>
                )}
                {user.plan === "premium" && (
                  <ul>
                    <li>✅ 4K Ultra HD + HDR</li>
                    <li>✅ 4 screens simultaneously</li>
                    <li>✅ Unlimited offline downloads</li>
                    <li>✅ All devices</li>
                    <li>✅ Ad-free experience</li>
                    <li>✅ Dolby Atmos audio</li>
                    <li>✅ Early access to new content</li>
                    <li>✅ Priority support</li>
                  </ul>
                )}
              </div>

              {/* ── Payment history ── */}
              <div className="profile-history">
                <h3>Payment History</h3>
                {payments.length === 0 ? (
                  <p className="profile-history__empty">No payments yet. Subscriptions you buy with Razorpay will appear here.</p>
                ) : payments.map(p => (
                  <div key={p._id} className="profile-history__item">
                    <div>
                      <div className="profile-history__plan">{p.plan} Plan · {p.billingCycle}</div>
                      <div className="profile-history__meta">
                        {fmtDate(p.createdAt)} · {p.method} · {p.status}
                        {p.transactionId ? ` · ${p.transactionId}` : ""}
                      </div>
                    </div>
                    <div className="profile-history__amount">₹{Number(p.amount).toLocaleString("en-IN")}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Security ── */}
          {activeTab === "security" && (
            <div className="profile-section">
              <h1 className="profile-section__title">Security Settings</h1>

              <div className="profile-security-card">
                <div className="profile-security-card__icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                </div>
                <div>
                  <h3>Password</h3>
                  <p>Last changed: Never</p>
                </div>
                <button className="profile-security-card__btn" onClick={() => setShowPwdForm(s => !s)}>
                  {showPwdForm ? "Cancel" : "Change Password"}
                </button>
              </div>

              {showPwdForm && (
                <div className="profile-security-card" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <div className="profile-inline-form">
                    <input type="password" className="profile-form-input" placeholder="Current password"
                      value={pwdForm.currentPassword}
                      onChange={e => setPwdForm(f => ({ ...f, currentPassword: e.target.value }))} autoComplete="current-password" />
                    <input type="password" className="profile-form-input" placeholder="New password (min. 8 characters)"
                      value={pwdForm.newPassword}
                      onChange={e => setPwdForm(f => ({ ...f, newPassword: e.target.value }))} autoComplete="new-password" />
                    <input type="password" className="profile-form-input" placeholder="Confirm new password"
                      value={pwdForm.confirm}
                      onChange={e => setPwdForm(f => ({ ...f, confirm: e.target.value }))} autoComplete="new-password" />
                    {pwdErr && <span className="profile-form-error">{pwdErr}</span>}
                    <div className="profile-form-row">
                      <button className="profile-security-card__btn" onClick={submitPassword} disabled={busy}>
                        {busy ? "Saving…" : "Save New Password"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="profile-security-card">
                <div className="profile-security-card__icon profile-security-card__icon--green">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.47 2 2 0 0 1 3.59 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                </div>
                <div>
                  <h3>Phone Number</h3>
                  <p>{user.phone || "Not set"}</p>
                </div>
                <button className="profile-security-card__btn" onClick={() => setShowPhoneForm(s => !s)}>
                  {showPhoneForm ? "Cancel" : "Update"}
                </button>
              </div>

              {showPhoneForm && (
                <div className="profile-security-card" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <div className="profile-inline-form">
                    <input type="tel" className="profile-form-input" placeholder="+91 98765 43210"
                      value={phoneVal} onChange={e => setPhoneVal(e.target.value)} autoComplete="tel" />
                    <div className="profile-form-row">
                      <button className="profile-security-card__btn" onClick={submitPhone} disabled={busy}>
                        {busy ? "Saving…" : "Save Phone Number"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="profile-danger-zone">
                <h3>Danger Zone</h3>
                <button className="profile-danger-btn" onClick={handleSignOut}>
                  Sign Out of All Devices
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Profile;
