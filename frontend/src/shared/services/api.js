// ═══════════════════════════════════════════════════════════
//  FlixStream API Service
//  Talks to the Express backend with server-side session cookies
//  (credentials: "include"). No tokens, ids or roles are sent
//  from the client — the backend session is the source of truth.
// ═══════════════════════════════════════════════════════════

const configuredBase = (import.meta.env.PROD ? "/api" : import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const BASE = /\/api$/i.test(configuredBase) ? configuredBase : `${configuredBase}/api`;
export const API_ORIGIN = BASE.replace(/\/api$/i, "");

const req = async (method, path, body) => {
  const opts = { method, credentials: "include", headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
};

const uploadImage = async (file) => {
  const form = new FormData();
  form.append("image", file);
  const res = await fetch(`${BASE}/uploads`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) throw new Error(data.error || "Image upload failed.");
  if (data.url && data.url.startsWith("/")) data.url = `${API_ORIGIN}${data.url}`;
  return data;
};

export const api = {
  // Auth (server-side sessions)
  register:       (d)  => req("POST", "/auth/register", d),
  login:          (d)  => req("POST", "/auth/login", d),
  logout:         ()   => req("POST", "/auth/logout", {}),
  me:             ()   => req("GET",  "/auth/me"),
  updateMe:       (d)  => req("PUT",  "/auth/me", d),
  changePassword: (d)  => req("POST", "/auth/change-password", d),
  forgotPassword: (d)  => req("POST", "/auth/forgot-password", d),

  // Movies
  getMovies:    (q = "") => req("GET",    `/movies${q}`),
  getMovie:     (id)     => req("GET",    `/movies/${id}`),
  createMovie:  (d)      => req("POST",   "/movies", d),
  updateMovie:  (id, d)  => req("PUT",    `/movies/${id}`, d),
  deleteMovie:  (id)     => req("DELETE", `/movies/${id}`),

  // Image upload (admin)
  uploadImage,

  // Users (admin)
  getUsers:    (q = "") => req("GET",    `/users${q}`),
  getUser:     (id)     => req("GET",    `/users/${id}`),
  updateUser:  (id, d)  => req("PUT",    `/users/${id}`, d),
  deleteUser:  (id)     => req("DELETE", `/users/${id}`),

  // Categories
  getPublicCategories: () => req("GET", "/categories"),
  getCategories:    ()       => req("GET",    "/categories/all"),
  createCategory:   (d)      => req("POST",   "/categories", d),
  updateCategory:   (id, d)  => req("PUT",    `/categories/${id}`, d),
  deleteCategory:   (id)     => req("DELETE", `/categories/${id}`),

  // Subscriptions
  getSubscriptions:    ()       => req("GET",    "/subscriptions"),
  createSubscription:  (d)      => req("POST",   "/subscriptions", d),
  updateSubscription:  (id, d)  => req("PUT",    `/subscriptions/${id}`, d),
  deleteSubscription:  (id)     => req("DELETE", `/subscriptions/${id}`),

  // Payments — Razorpay (server-created orders, server-verified)
  createRazorpayOrder:   (d) => req("POST", "/payments/razorpay/order", d),
  verifyRazorpayPayment: (d) => req("POST", "/payments/razorpay/verify", d),
  reportPaymentFailure:  (d) => req("POST", "/payments/razorpay/failure", d),
  getPayments:    ()       => req("GET",    "/payments"),
  paymentHistory: (q = "") => req("GET",    `/payments/history${q}`),

  // Settings (admin)
  getSettings: () => req("GET", "/settings"),
  saveSettings: (d) => req("PUT", "/settings", d),

  // Dashboard stats
  getStats: () => req("GET", "/stats"),

  // Health check
  health: () => req("GET", "/health"),
};

export default api;
