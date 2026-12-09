import { useEffect, useState } from "react";
import api, { API_ORIGIN } from "./api";

/**
 * Normalizes a movie from either source (static catalog data or the
 * MongoDB API) into the shape every browse component expects.
 */
export const normalizeMovie = (m) => {
  if (!m) return m;
  const abs = (url) => (typeof url === "string" && url.startsWith("/uploads/") ? `${API_ORIGIN}${url}` : url);
  return {
    ...m,
    id: String(m._id || m.id || ""),
    _id: m._id || m.id || "",
    poster: abs(m.poster || ""),
    backdrop: abs(m.backdrop || m.poster || ""),
    genre: Array.isArray(m.genre) && m.genre.length ? m.genre : (m.category ? [m.category] : []),
    rating: Number(m.rating || 0),
    year: Number(m.year || 0),
    playbackAvailable: Boolean(m.playbackAvailable),
    videoFormat: m.videoFormat || "none",
    isExternal: Boolean(m.isExternal),
    cast: (m.cast || []).map((c) =>
      typeof c === "string" ? { name: c, role: "", photo: "" } : c
    ),
  };
};

/**
 * Catalog hook: starts from the built-in static catalog (instant render,
 * original design/data untouched), then merges in the live MongoDB
 * catalog when the API is reachable — so titles added/edited in the
 * Admin Dashboard appear in browsing without losing any static titles.
 */
export const useCatalog = (fallback = []) => {
  const [catalog, setCatalog] = useState(() => (fallback || []).map(normalizeMovie));

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await api.getMovies("?limit=500");
        if (!alive || !data.movies?.length) return;
        const fromDb = data.movies.map(normalizeMovie);
        const dbTitles = new Set(fromDb.map(m => (m.title || "").toLowerCase()));
        const extras = (fallback || [])
          .map(normalizeMovie)
          .filter(m => !dbTitles.has((m.title || "").toLowerCase()));
        setCatalog([...fromDb, ...extras]);
      } catch {
        // Backend unreachable — keep the static catalog.
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return catalog;
};

export default useCatalog;
