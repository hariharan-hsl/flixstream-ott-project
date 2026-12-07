import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

/**
 * Authentication uses secure server-side sessions (express-session +
 * MongoDB store + httpOnly cookie). The browser never stores passwords,
 * tokens or roles — on load we simply ask the backend who is signed in.
 */
const initialsOf = (name = "") =>
  name.trim().split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "F";

export const normalizeUser = (u) => {
  if (!u) return null;
  const name = u.name || "";
  return {
    ...u,
    id: String(u.id || u._id || ""),
    _id: u._id || u.id || "",
    name,
    email: u.email || "",
    phone: u.phone || "",
    plan: u.plan || "basic",
    role: u.role || "user",
    avatar: u.avatar && u.avatar.length <= 3 ? u.avatar : initialsOf(name),
    joinedAt: u.joinedAt || u.createdAt || "",
  };
};

// ── Provider ─────────────────────────────────────────────────
export const AuthProvider = ({ children }) => {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.me();
      const u = normalizeUser(data.user);
      setUser(u);
      return u;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  // Restore session on mount (session cookie → backend → user)
  useEffect(() => {
    let alive = true;
    (async () => {
      const u = await refreshUser();
      if (alive) setLoading(false);
      return u;
    })();
    return () => { alive = false; };
  }, [refreshUser]);

  /* ─── signIn ─────────────────────────────────────────── */
  const signIn = async ({ email, password, remember }) => {
    try {
      const data = await api.login({ email: email.trim(), password, remember: !!remember });
      const u = normalizeUser(data.user);
      setUser(u);
      return { ok: true, user: u };
    } catch (err) {
      return { ok: false, error: err.message || "Sign in failed." };
    }
  };

  /* ─── signUp ─────────────────────────────────────────── */
  const signUp = async ({ name, email, phone, password, confirm, plan }) => {
    try {
      const data = await api.register({
        name: name.trim(),
        email: email.trim(),
        phone: (phone || "").trim(),
        password,
        confirmPassword: confirm || password,
        // `plan` is a display preference only — the backend creates a
        // Basic account; paid plans activate after Razorpay verification.
        plan,
      });
      const u = normalizeUser(data.user);
      setUser(u);
      return { ok: true, user: u };
    } catch (err) {
      return { ok: false, error: err.message || "Registration failed." };
    }
  };

  /* ─── signOut ────────────────────────────────────────── */
  const signOut = async () => {
    try { await api.logout(); } catch { /* session may already be gone */ }
    setUser(null);
  };

  /* ─── updatePlan ─────────────────────────────────────── */
  // Accepts a full user object (from payment verification) or a plan slug.
  const updatePlan = (planOrUser) => {
    if (!planOrUser) return;
    if (typeof planOrUser === "object") {
      setUser(normalizeUser(planOrUser));
    } else if (user) {
      setUser({ ...user, plan: planOrUser });
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, updatePlan, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
