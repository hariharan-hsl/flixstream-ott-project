import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "@shared/context/AuthContext";
import Navbar        from "@shared/components/Navbar";
import Footer        from "@shared/components/Footer";
import Home          from "@features/browse/Home";
import Movies        from "@features/browse/Movies";
import TVShows       from "@features/browse/TVShows";
import Trending      from "@features/browse/Trending";
import TopRated      from "@features/browse/TopRated";
import MovieDetail   from "@features/catalog/MovieDetail";
import SignIn        from "@features/auth/SignIn";
import SignUp        from "@features/auth/SignUp";
import Pricing       from "@features/payments/Pricing";
import Profile       from "@features/profile/Profile";
import ForgotPassword from "@features/auth/ForgotPassword";

// Admin pages
import AdminDashboard     from "@features/admin/AdminDashboard";
import AdminMovies        from "@features/admin/AdminMovies";
import AdminAddMovie      from "@features/admin/AdminAddMovie";
import AdminUsers         from "@features/admin/AdminUsers";
import AdminSubscriptions from "@features/admin/AdminSubscriptions";
import AdminPayments      from "@features/admin/AdminPayments";
import AdminCategories    from "@features/admin/AdminCategories";
import AdminSettings      from "@features/admin/AdminSettings";
import AdminDiscovery     from "@features/admin/AdminDiscovery";

import "./App.css";

/* ── Standalone pages (no shared Navbar/Footer) ── */
const STANDALONE = [
  "/signin", "/signup", "/pricing", "/profile",
  "/forgot-password", "/admin",
];

const isStandalone = (path) =>
  STANDALONE.some(p => path === p || path.startsWith(p + "/"));

/* ── Session-protected route wrappers ── */
const RouteLoader = () => (
  <div style={{ display: "grid", placeItems: "center", minHeight: "60vh", color: "rgba(255,255,255,0.5)", fontSize: 14 }}>
    Loading…
  </div>
);

const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <RouteLoader />;
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
};

/* ── Layout wrapper ── */
const AppInner = () => {
  const { pathname } = useLocation();
  const standalone   = isStandalone(pathname);

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to content</a>
      {!standalone && <Navbar />}
      <main id="main-content" tabIndex={-1} className={standalone ? "" : "app__main"}>
        <Routes>
          {/* ── Public pages ── */}
          <Route path="/"                element={<Home />} />
          <Route path="/movies"          element={<Movies />} />
          <Route path="/tv"              element={<TVShows />} />
          <Route path="/trending"        element={<Trending />} />
          <Route path="/top-rated"       element={<TopRated />} />
          <Route path="/movie/:id"       element={<MovieDetail />} />

          {/* ── Auth pages ── */}
          <Route path="/signin"          element={<SignIn />} />
          <Route path="/signup"          element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/pricing"         element={<Pricing />} />
          <Route path="/profile"         element={<ProtectedRoute><Profile /></ProtectedRoute>} />

          {/* ── Admin pages (real admin required) ── */}
          <Route path="/admin"                   element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/movies"            element={<ProtectedRoute adminOnly><AdminMovies /></ProtectedRoute>} />
          <Route path="/admin/movies/add"        element={<ProtectedRoute adminOnly><AdminAddMovie /></ProtectedRoute>} />
          <Route path="/admin/users"             element={<ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>} />
          <Route path="/admin/subscriptions"     element={<ProtectedRoute adminOnly><AdminSubscriptions /></ProtectedRoute>} />
          <Route path="/admin/payments"          element={<ProtectedRoute adminOnly><AdminPayments /></ProtectedRoute>} />
          <Route path="/admin/discovery"         element={<ProtectedRoute adminOnly><AdminDiscovery /></ProtectedRoute>} />
          <Route path="/admin/categories"        element={<ProtectedRoute adminOnly><AdminCategories /></ProtectedRoute>} />
          <Route path="/admin/settings"          element={<ProtectedRoute adminOnly><AdminSettings /></ProtectedRoute>} />
        </Routes>
      </main>
      {!standalone && <Footer />}
      <Toaster
        position="top-center"
        containerStyle={{ top: "calc(72px + env(safe-area-inset-top, 0px))" }}
        toastOptions={{ style: { background: "#1e1e2a", color: "#fff" } }}
      />
    </div>
  );
};

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  </AuthProvider>
);

export default App;
