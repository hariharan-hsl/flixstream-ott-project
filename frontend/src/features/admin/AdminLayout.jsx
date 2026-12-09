import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import FlixLogo from "../../shared/components/FlixLogo";
import ProfileAvatar from "../../shared/components/ProfileAvatar";
import "./Admin.css";

const NAV_ITEMS = [
  { path: "/admin",                   icon: "📊", label: "Dashboard" },
  { path: "/admin/movies",            icon: "🎬", label: "Movie Management" },
  { path: "/admin/movies/add",        icon: "➕", label: "Add New Movie" },
  { path: "/admin/discovery",         icon: "🌐", label: "Discovery & Rights" },
  { path: "/admin/categories",        icon: "🏷️",  label: "Categories" },
  { path: "/admin/users",             icon: "👥", label: "User Management" },
  { path: "/admin/subscriptions",     icon: "💎", label: "Subscriptions" },
  { path: "/admin/payments",          icon: "💳", label: "Payments" },
  { path: "/admin/settings",          icon: "⚙️",  label: "Settings" },
];

const AdminLayout = ({ children }) => {
  const { user, loading, signOut } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen,  setMobileOpen]  = useState(false);

  // Redirect non-admins (only once the session check has finished)
  useEffect(() => {
    if (loading) return;
    if (user && user.role !== "admin") navigate("/", { replace: true });
    if (!user) navigate("/signin", { replace: true });
  }, [user, loading]);

  /* Lock background scrolling while the mobile drawer is open. */
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mobileOpen]);
  if (loading) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: "100vh", color: "rgba(255,255,255,0.5)", fontSize: 14, background: "#0a0a0f" }}>
        Loading…
      </div>
    );
  }

  const handleSignOut = () => { signOut(); navigate("/"); };

  const isActive = (path) => {
    if (path === "/admin") return location.pathname === "/admin";
    return location.pathname.startsWith(path);
  };

  return (
    <div className={`adm-shell ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div className="adm-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      {/* ── Sidebar ── */}
      <aside className={`adm-sidebar ${mobileOpen ? "adm-sidebar--mobile-open" : ""}`}>
        {/* Logo */}
        <div className="adm-sidebar__logo">
          <FlixLogo size="sm" linkTo="/" />
          <span className="adm-sidebar__admin-tag">ADMIN</span>
          <button className="adm-sidebar__collapse" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Collapse sidebar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {sidebarOpen
                ? <path d="M15 18l-6-6 6-6"/>
                : <path d="M9 18l6-6-6-6"/>}
            </svg>
          </button>
        </div>

        {/* Admin Info */}
        <div className="adm-sidebar__user">
          <div className="adm-sidebar__avatar"><ProfileAvatar value={user?.avatar} name={user?.name} animated /></div>
          {sidebarOpen && (
            <div className="adm-sidebar__user-info">
              <span className="adm-sidebar__user-name">{user?.name || "Admin"}</span>
              <span className="adm-sidebar__user-role">Administrator</span>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="adm-sidebar__nav">
          {NAV_ITEMS.map(item => (
            <Link
              key={item.path}
              to={item.path}
              className={`adm-nav-item ${isActive(item.path) ? "adm-nav-item--active" : ""}`}
              onClick={() => setMobileOpen(false)}
              title={!sidebarOpen ? item.label : ""}
            >
              <span className="adm-nav-item__icon">{item.icon}</span>
              {sidebarOpen && <span className="adm-nav-item__label">{item.label}</span>}
              {sidebarOpen && isActive(item.path) && <span className="adm-nav-item__dot" />}
            </Link>
          ))}
        </nav>

        {/* Footer */}
        <div className="adm-sidebar__footer">
          <Link to="/" className="adm-nav-item" title={!sidebarOpen ? "View Site" : ""}>
            <span className="adm-nav-item__icon">🌐</span>
            {sidebarOpen && <span className="adm-nav-item__label">View Site</span>}
          </Link>
          <button className="adm-nav-item adm-nav-item--signout" onClick={handleSignOut} title={!sidebarOpen ? "Sign Out" : ""}>
            <span className="adm-nav-item__icon">🚪</span>
            {sidebarOpen && <span className="adm-nav-item__label">Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* ── Main Area ── */}
      <div className="adm-main">
        {/* Top Bar */}
        <header className="adm-topbar">
          <button className="adm-topbar__menu" onClick={() => setMobileOpen(true)} aria-label="Open admin menu" aria-expanded={mobileOpen}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <div className="adm-topbar__title">
            {NAV_ITEMS.find(n => isActive(n.path))?.label || "Dashboard"}
          </div>
          <div className="adm-topbar__right">
            <span className="adm-topbar__live">● LIVE</span>
            <div className="adm-topbar__user">
              <div className="adm-topbar__avatar"><ProfileAvatar value={user?.avatar} name={user?.name} animated /></div>
              <span className="adm-topbar__name">{user?.name}</span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="adm-content">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
