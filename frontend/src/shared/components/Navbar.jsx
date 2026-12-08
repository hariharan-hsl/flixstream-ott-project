import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { movies as staticMovies } from "../data/movies";
import { useCatalog } from "../services/useCatalog";
import { useAuth } from "../context/AuthContext";
import FlixLogo from "./FlixLogo";
import ProfileAvatar from "./ProfileAvatar";
import "./Navbar.css";

const PLAN_COLORS = { basic: "#f5a623", standard: "#1a6ef5", premium: "#21d07a", admin: "#e50914" };
const PLAN_LABELS = { basic: "Basic", standard: "Standard", premium: "Premium", admin: "Admin" };

/* Bottom tab bar icons (mobile, Hotstar-style) */
const TAB_ICONS = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11.5 12 3l9 8.5"/><path d="M5.5 9.5V21h13V9.5"/>
    </svg>
  ),
  film: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>
    </svg>
  ),
  tv: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3"/>
    </svg>
  ),
  flame: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22c4 0 7-2.9 7-7 0-3-2-5.5-3.5-7C14 9.5 13 10 13 12c-2-1-2.5-3.5-2-6-3 2-5 4.8-5 8 0 4.4 2.6 8 6 8z"/>
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-5.5 8-5.5s6.5 1.5 8 5.5"/>
    </svg>
  ),
};

const Navbar = () => {
  const [scrolled,       setScrolled]       = useState(false);
  const [menuOpen,       setMenuOpen]        = useState(false);
  const [searchOpen,     setSearchOpen]      = useState(false);
  const [searchQuery,    setSearchQuery]     = useState("");
  const [searchResults,  setSearchResults]   = useState([]);
  const [userMenuOpen,   setUserMenuOpen]    = useState(false);
  const searchRef  = useRef(null);
  const userRef    = useRef(null);
  const location   = useLocation();
  const navigate   = useNavigate();
  const { user, signOut } = useAuth();
  const catalog    = useCatalog(staticMovies);
  const movies     = catalog.length ? catalog : staticMovies;

  /* scroll */
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);

  /* Keep the page behind the mobile navigation from scrolling. */
  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [menuOpen]);
  /* Close mobile search/menu on navigation */
  useEffect(() => {
    setSearchOpen(false); setSearchQuery(""); setSearchResults([]); setMenuOpen(false);
  }, [location.pathname]);

  /* live search */
  useEffect(() => {
    if (searchQuery.trim().length > 1) {
      const q = searchQuery.toLowerCase();
      setSearchResults(
        movies.filter(m =>
          m.title.toLowerCase().includes(q) || m.genre.some(g => g.toLowerCase().includes(q))
        ).slice(0, 6)
      );
    } else setSearchResults([]);
  }, [searchQuery, movies]);

  /* click-outside search */
  useEffect(() => {
    const fn = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false); setSearchQuery(""); setSearchResults([]);
      }
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  /* click-outside user menu */
  useEffect(() => {
    const fn = (e) => {
      if (userRef.current && !userRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const rColor = (r) => r >= 7.5 ? "#21d07a" : r >= 5 ? "#d2a30e" : "#e54040";

  const handleResultClick = (id) => {
    navigate(`/movie/${id}`);
    setSearchOpen(false); setSearchQuery(""); setSearchResults([]); setMenuOpen(false);
  };

  const handleSignOut = () => {
    signOut(); setUserMenuOpen(false); navigate("/");
  };

  const navLinks = [
    { label: "Home",      path: "/" },
    { label: "Movies",    path: "/movies" },
    { label: "TV Shows",  path: "/tv" },
    { label: "Trending",  path: "/trending" },
    { label: "Top Rated", path: "/top-rated" },
  ];

  /* Mobile bottom tab bar (shown ≤768px only) */
  const detailType = location.pathname.startsWith("/movie/")
    ? movies.find(m => String(m.id) === location.pathname.split("/")[2])?.type
    : null;
  const activePath = detailType ? (detailType === "tv" ? "/tv" : "/movies") : location.pathname;
  const bottomItems = [
    { label: "Home",     path: "/",          icon: TAB_ICONS.home },
    { label: "Movies",   path: "/movies",    icon: TAB_ICONS.film },
    { label: "TV Shows", path: "/tv",        icon: TAB_ICONS.tv },
    { label: "Trending", path: "/trending",  icon: TAB_ICONS.flame },
    user
      ? { label: "My Space", path: "/profile", icon: TAB_ICONS.user }
      : { label: "Sign In",  path: "/signin",  icon: TAB_ICONS.user },
  ];

  return (
    <>
    <nav className={`navbar ${scrolled ? "navbar--scrolled" : ""}`}>
      <div className="navbar__inner">

        {/* Logo */}
        <FlixLogo size="md" linkTo="/" />

        {/* Desktop nav links */}
        <ul className="navbar__links">
          {navLinks.map(link => (
            <li key={link.path}>
              <Link to={link.path}
                className={`navbar__link ${location.pathname === link.path ? "navbar__link--active" : ""}`}>
                {link.label}
                {location.pathname === link.path && <span className="navbar__link-dot" />}
              </Link>
            </li>
          ))}
        </ul>

        {/* Right side */}
        <div className="navbar__right">

          {/* Search */}
          <div ref={searchRef} className={`navbar__search ${searchOpen ? "open" : ""}`}>
            <div className="navbar__search-bar">
              <svg className="navbar__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input className="navbar__search-input" type="text"
                placeholder="Search titles, genres…"
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                autoFocus={searchOpen} />
              {searchQuery && (
                <button className="navbar__search-clear"
                  onClick={() => { setSearchQuery(""); setSearchResults([]); }}>✕</button>
              )}
              {searchOpen && (
                <button className="navbar__search-close" aria-label="Close search"
                  onClick={() => { setSearchOpen(false); setSearchQuery(""); setSearchResults([]); }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12"/>
                  </svg>
                </button>
              )}
            </div>
            {searchResults.length > 0 && (
              <div className="navbar__search-results">
                {searchResults.map(m => (
                  <button key={m.id} className="navbar__search-item" onClick={() => handleResultClick(m.id)}>
                    <img src={m.poster} alt={m.title} className="navbar__search-poster"
                      onError={e => { e.target.style.display = "none"; }} loading="lazy" />
                    <div className="navbar__search-item-info">
                      <span className="navbar__search-item-title">{m.title}</span>
                      <span className="navbar__search-item-meta">
                        <span className={`ns-type ns-type--${m.type}`}>{m.type === "tv" ? "TV" : "Movie"}</span>
                        {m.year}&nbsp;·&nbsp;
                        <span style={{ color: rColor(m.rating) }}>★ {m.rating}</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {!searchOpen && (
            <button className="navbar__icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
            </button>
          )}

          {/* Auth area */}
          {user ? (
            <div className="navbar__user" ref={userRef}>
              <button className="navbar__avatar-btn" onClick={() => setUserMenuOpen(!userMenuOpen)}>
                <div className="navbar__avatar">
                  <ProfileAvatar value={user.avatar} name={user.name} animated />
                </div>
                <div className="navbar__user-info">
                  <span className="navbar__user-name">{user.name}</span>
                  <span className="navbar__user-plan"
                    style={{ color: PLAN_COLORS[user.plan] }}>
                    {PLAN_LABELS[user.plan]}
                  </span>
                </div>
                <svg className={`navbar__chevron ${userMenuOpen ? "open" : ""}`}
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </button>

              {userMenuOpen && (
                <div className="navbar__user-menu">
                  <div className="navbar__user-menu-header">
                    <div className="navbar__user-menu-avatar">
                      <ProfileAvatar value={user.avatar} name={user.name} animated />
                    </div>
                    <div>
                      <p className="navbar__user-menu-name">{user.name}</p>
                      <p className="navbar__user-menu-email">{user.email}</p>
                    </div>
                  </div>
                  <div className="navbar__user-menu-plan">
                    <span className="navbar__user-menu-plan-badge"
                      style={{ background: PLAN_COLORS[user.plan] }}>
                      {PLAN_LABELS[user.plan]} Plan
                    </span>
                  </div>
                  <div className="navbar__user-menu-items">
                    <Link to="/profile"  className="navbar__user-menu-item" onClick={() => setUserMenuOpen(false)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                        <circle cx="12" cy="7" r="4"/>
                      </svg>
                      My Profile
                    </Link>
                    <Link to="/pricing"  className="navbar__user-menu-item" onClick={() => setUserMenuOpen(false)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/>
                        <line x1="1" y1="10" x2="23" y2="10"/>
                      </svg>
                      Manage Plan
                    </Link>
                    {user.role === "admin" && (
                      <Link to="/admin"  className="navbar__user-menu-item navbar__user-menu-item--admin"
                        onClick={() => setUserMenuOpen(false)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17 5.8 21.3l2.4-7.4L2 9.4h7.6z"/>
                        </svg>
                        Admin Dashboard
                      </Link>
                    )}
                    <button className="navbar__user-menu-item navbar__user-menu-item--signout"
                      onClick={handleSignOut}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                      </svg>
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="navbar__auth-btns">
              <Link to="/signin"  className="navbar__signin-link">Sign In</Link>
              <Link to="/signup"  className="navbar__signup-btn">Get Started</Link>
            </div>
          )}

          {/* Hamburger */}
          <button className={`navbar__hamburger ${menuOpen ? "open" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="navbar-mobile-menu">
            <span/><span/><span/>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="navbar__mobile-menu" id="navbar-mobile-menu">
          {navLinks.map(link => (
            <Link key={link.path} to={link.path}
              className={`navbar__mobile-link ${location.pathname === link.path ? "active" : ""}`}
              onClick={() => setMenuOpen(false)}>
              {link.label}
            </Link>
          ))}
          <div className="navbar__mobile-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input type="text" placeholder="Search…"
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          </div>
          {searchResults.length > 0 && (
            <div className="navbar__mobile-results">
              {searchResults.map(m => (
                <button key={m.id} className="navbar__search-item" onClick={() => handleResultClick(m.id)}>
                  <img src={m.poster} alt={m.title} className="navbar__search-poster"
                    onError={e => { e.target.style.display = "none"; }} loading="lazy" />
                  <div className="navbar__search-item-info">
                    <span className="navbar__search-item-title">{m.title}</span>
                    <span className="navbar__search-item-meta">{m.year}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
          <div className="navbar__mobile-auth">
            {user ? (
              <button className="navbar__mobile-signout" onClick={() => { handleSignOut(); setMenuOpen(false); }}>
                Sign Out
              </button>
            ) : (
              <>
                <Link to="/signin" className="navbar__mobile-signin-link" onClick={() => setMenuOpen(false)}>Sign In</Link>
                <Link to="/signup" className="navbar__mobile-signup-btn" onClick={() => setMenuOpen(false)}>Get Started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>

    {/* Mobile bottom tab bar */}
    <div className="bottomnav" role="navigation" aria-label="Mobile">
      {bottomItems.map(item => (
        <Link
          key={item.path}
          to={item.path}
          className={`bottomnav__item ${activePath === item.path ? "bottomnav__item--active" : ""}`}
          aria-current={activePath === item.path ? "page" : undefined}
        >
          {item.icon}
          <span>{item.label}</span>
        </Link>
      ))}
    </div>
    </>
  );
};

export default Navbar;
