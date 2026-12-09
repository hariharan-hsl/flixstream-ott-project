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

const sendSignupNotification = async ({ name, email, phone }) => {
  const res = await fetch("https://formspree.io/f/xjyrgvay", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name, email, phone }),
  });
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) throw new Error(data.error || "Signup notification failed.");
  return data;
};

export const api = {
  // Auth (server-side sessions)
  register:       (d)  => req("POST", "/auth/register", d),
  sendSignupNotification,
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

  // Playback (active subscription required; server returns a signed URL)
  getPlayback:  (id)     => req("GET",    `/movies/${id}/playback`),

  // External discovery (admin)
  getDiscoveryProviders: ()       => req("GET",  "/discovery/providers"),
  getDiscoverySummary:   ()       => req("GET",  "/discovery/summary"),
  discoverExternal:      (q = "") => req("GET",  `/discovery/discover${q}`),
  investigateExternal:   (d)      => req("POST", "/discovery/investigate", d),
  importExternal:        (d)      => req("POST", "/discovery/import", d),
  verifyMovieLicense:    (id, d)  => req("PUT",  `/discovery/movies/${id}/license`, d),
  setMovieVideo:         (id, d)  => req("PUT",  `/discovery/movies/${id}/video`, d),
  testMovieVideo:        (id)     => req("POST", `/discovery/movies/${id}/test-video`, {}),
  publishMovie:          (id)     => req("POST", `/discovery/movies/${id}/publish`, {}),
  unpublishMovie:        (id)     => req("POST", `/discovery/movies/${id}/unpublish`, {}),
  rejectMovie:           (id, d)  => req("POST", `/discovery/movies/${id}/reject`, d || {}),
  markMovieUnavailable:  (id)     => req("POST", `/discovery/movies/${id}/mark-unavailable`, {}),
  fetchMovieTrailer:     (id)     => req("POST", `/discovery/movies/${id}/trailer`, {}),

  // TMDB trailer enrichment (admin)
  getTrailerStatus:      ()       => req("GET",  "/discovery/trailers/status"),
  startTrailerBackfill:  (d)      => req("POST", "/discovery/trailers/backfill", d || {}),
  getTrailerBackfill:    ()       => req("GET",  "/discovery/trailers/backfill"),

  // Authorized cloud video hosting (admin)
  getVideoHostingStatus: () => req("GET", "/uploads/video/status"),
  hostVideoFromUrl:      (d) => req("POST", "/uploads/video/remote", d),
  uploadVideo: async (file, fields = {}) => {
    const form = new FormData();
    form.append("video", file);
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null) form.append(key, value);
    });
    const res = await fetch(`${BASE}/uploads/video`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    let data = {};
    try { data = await res.json(); } catch { /* ignore */ }
    if (!res.ok) throw new Error(data.error || "Video upload failed.");
    return data;
  },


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
