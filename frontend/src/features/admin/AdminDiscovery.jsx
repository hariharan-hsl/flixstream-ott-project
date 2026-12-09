import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import ConfirmModal from "./ConfirmModal";
import { useToast } from "./useToast";
import api from "../../shared/services/api";
import "./AdminDiscovery.css";

/* ────────────────────────────────────────────────────────────
   Constants + small presentational helpers
   ──────────────────────────────────────────────────────────── */

const PROVIDER_LABELS = {
  wikimedia: "Wikimedia Commons",
  "internet-archive": "Internet Archive",
  tmdb: "TMDB",
  manual: "Existing catalogue",
};

const SECTIONS = [
  { id: "existing",    label: "Existing Movies",           icon: "🎬" },
  { id: "discover",    label: "Discover External Movies",  icon: "🌐" },
  { id: "license",     label: "License Verification",      icon: "⚖️" },
  { id: "video",       label: "Video Availability",        icon: "🎞️" },
  { id: "pending",     label: "Pending Approval",          icon: "⏳" },
  { id: "published",   label: "Published Movies",          icon: "✅" },
  { id: "unavailable", label: "Unavailable Videos",        icon: "⛔" },
];

const isExternalMovie = (m) =>
  Boolean(m?.isExternal) ||
  m?.catalogOrigin === "external" ||
  ["tmdb", "wikimedia", "internet-archive"].includes(m?.source?.provider);

const TRAILER_URL_RE =
  /(?:youtube\.com|youtu\.be|vimeo\.com)|\.(?:mp4|webm|ogv|m4v|m3u8)(?:\?|#|$)/i;
const hasTrailer = (m) => TRAILER_URL_RE.test(String(m?.trailerUrl || ""));

const providerLabel = (m) =>
  PROVIDER_LABELS[m?.source?.provider] || m?.platform || "External";

const licenseLabel = (m) => m?.license?.name || "Unverified";

const licenseTone = (status) =>
  status === "verified" ? "green"
  : status === "rejected" ? "red"
  : status === "metadata-only" ? "amber"
  : "amber";

const Pill = ({ tone = "neutral", children }) => (
  <span className={`disc-pill disc-pill--${tone}`}>{children}</span>
);

const CheckList = ({ checks }) => {
  if (!checks) return null;
  const items = [
    ["metadataSourceRecorded", "Metadata source"],
    ["videoSourceVerified", "Video source"],
    ["commercialRightsConfirmed", "Commercial rights"],
    ["licenseRequirementsSatisfied", "License terms"],
    ["playbackTested", "Playback test"],
  ];
  return (
    <ul className="disc-checks">
      {items.map(([key, label]) => {
        const ok = Boolean(checks.checks?.[key]);
        return (
          <li key={key} className={ok ? "disc-checks__item disc-checks__item--ok" : "disc-checks__item"}>
            <span className="disc-checks__mark">{ok ? "✓" : "○"}</span>
            {label}
          </li>
        );
      })}
    </ul>
  );
};

const Thumb = ({ movie }) => (
  <div className="disc-thumb">
    {movie.poster ? (
      <img src={movie.poster} alt="" loading="lazy" decoding="async"
        onError={(e) => { e.currentTarget.style.display = "none"; }} />
    ) : (
      <span>🎬</span>
    )}
  </div>
);

const EmptyState = ({ icon = "🔎", title, text }) => (
  <div className="adm-empty">
    <div className="adm-empty__icon">{icon}</div>
    <h3>{title}</h3>
    <p>{text}</p>
  </div>
);

/* ────────────────────────────────────────────────────────────
   License verification modal
   ──────────────────────────────────────────────────────────── */

const LicenseModal = ({ movie, onClose, onSaved, toast }) => {
  const [form, setForm] = useState({
    licenseName: "",
    licenseUrl: "",
    commercialUseAllowed: false,
    requiresAttribution: false,
    shareAlike: false,
    attribution: "",
    evidenceUrl: "",
    notes: "",
    confirm: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!movie) return;
    const lic = movie.license || {};
    const ver = movie.verification || {};
    setForm({
      licenseName: lic.name || "",
      licenseUrl: lic.url || "",
      commercialUseAllowed: Boolean(lic.commercialUseAllowed),
      requiresAttribution: Boolean(lic.requiresAttribution),
      shareAlike: Boolean(lic.shareAlike),
      attribution: movie.source?.attribution || lic.attribution || "",
      evidenceUrl: ver.rightsEvidenceUrl || "",
      notes: ver.notes || lic.notes || "",
      confirm: lic.status === "verified",
    });
  }, [movie]);

  if (!movie) return null;
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.verifyMovieLicense(movie._id, form);
      toast(res.message || "License record saved.", "success");
      await onSaved();
      onClose();
    } catch (err) {
      toast(err.message || "Could not save license verification.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__header">
          <div className="adm-modal__title">⚖️ License Verification</div>
          <button className="adm-modal__close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="disc-modal-intro">
          <strong>{movie.title}</strong>
          <span>{providerLabel(movie)} · <a href={movie.source?.sourceUrl} target="_blank" rel="noopener noreferrer">open source page ↗</a></span>
        </div>

        <form className="adm-form" onSubmit={submit}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">License name</label>
              <input className="adm-input" value={form.licenseName}
                onChange={(e) => set("licenseName", e.target.value)}
                placeholder="e.g. CC BY-SA 4.0 / Public domain" required />
            </div>
            <div className="adm-field">
              <label className="adm-label">License URL</label>
              <input className="adm-input" value={form.licenseUrl}
                onChange={(e) => set("licenseUrl", e.target.value)}
                placeholder="https://creativecommons.org/licenses/..." />
            </div>
            <div className="adm-field">
              <label className="adm-label">Commercial use allowed?</label>
              <select className="adm-select" value={form.commercialUseAllowed ? "yes" : "no"}
                onChange={(e) => set("commercialUseAllowed", e.target.value === "yes")}>
                <option value="no">No / not proven</option>
                <option value="yes">Yes — commercial streaming permitted</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Attribution required?</label>
              <select className="adm-select" value={form.requiresAttribution ? "yes" : "no"}
                onChange={(e) => set("requiresAttribution", e.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes — keep the credit line</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Share-alike?</label>
              <select className="adm-select" value={form.shareAlike ? "yes" : "no"}
                onChange={(e) => set("shareAlike", e.target.value === "yes")}>
                <option value="no">No</option>
                <option value="yes">Yes — adaptations inherit the license</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Rights evidence URL</label>
              <input className="adm-input" value={form.evidenceUrl}
                onChange={(e) => set("evidenceUrl", e.target.value)}
                placeholder="Link to the license page / permission email / contract" />
            </div>
            <div className="adm-field adm-field--full">
              <label className="adm-label">Attribution / credit line</label>
              <input className="adm-input" value={form.attribution}
                onChange={(e) => set("attribution", e.target.value)}
                placeholder='e.g. "Big Buck Bunny" by Blender Foundation, CC BY 3.0' />
            </div>
            <div className="adm-field adm-field--full">
              <label className="adm-label">Verification notes</label>
              <textarea className="adm-textarea" value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="Who checked the rights, what was reviewed, any conditions..." />
            </div>
          </div>

          <label className="disc-confirm">
            <input type="checkbox" checked={form.confirm}
              onChange={(e) => set("confirm", e.target.checked)} />
            <span>
              I confirm I reviewed the license and evidence, and that this title may be distributed
              commercially on this platform. <em>(This does not publish it automatically.)</em>
            </span>
          </label>

          <div className="adm-modal__footer">
            <button type="button" className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {saving ? "Saving…" : "Save verification"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────
   Video source modal (URLs + authorized cloud hosting + test)
   ──────────────────────────────────────────────────────────── */

const VideoModal = ({ movie, hosting, onClose, onSaved, toast }) => {
  const [playbackUrl, setPlaybackUrl] = useState("");
  const [hlsUrl, setHlsUrl] = useState("");
  const [hostUrl, setHostUrl] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!movie) return;
    setPlaybackUrl(movie.video?.playbackUrl || "");
    setHlsUrl(movie.video?.hlsUrl || "");
    setHostUrl(movie.video?.playbackUrl || "");
  }, [movie]);

  if (!movie) return null;

  const save = async () => {
    if (!playbackUrl.trim() && !hlsUrl.trim()) {
      return toast("Provide an MP4/WebM URL or an HLS URL.", "error");
    }
    setBusy("save");
    try {
      await api.setMovieVideo(movie._id, { playbackUrl: playbackUrl.trim(), hlsUrl: hlsUrl.trim() });
      toast("Video source saved. Run the playback test.", "success");
      await onSaved();
      onClose();
    } catch (err) {
      toast(err.message || "Could not save the video source.", "error");
    } finally { setBusy(""); }
  };

  const testNow = async () => {
    setBusy("test");
    try {
      const res = await api.testMovieVideo(movie._id);
      toast(res.message, res.passed ? "success" : "error");
      await onSaved();
      onClose();
    } catch (err) {
      toast(err.message || "Playback test failed.", "error");
    } finally { setBusy(""); }
  };

  const hostRemote = async () => {
    if (!hostUrl.trim()) return toast("Enter the video URL to copy.", "error");
    setBusy("host");
    try {
      const res = await api.hostVideoFromUrl({ url: hostUrl.trim(), movieId: movie._id, title: movie.title });
      toast(res.message || "Copied to authorized hosting.", "success");
      await onSaved();
      onClose();
    } catch (err) {
      toast(err.message || "Hosting failed.", "error");
    } finally { setBusy(""); }
  };

  const uploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("upload");
    try {
      const res = await api.uploadVideo(file, { movieId: movie._id, title: movie.title });
      toast(res.message || "Video uploaded.", "success");
      await onSaved();
      onClose();
    } catch (err) {
      toast(err.message || "Video upload failed.", "error");
    } finally {
      setBusy("");
      e.target.value = "";
    }
  };

  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal adm-modal--lg" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__header">
          <div className="adm-modal__title">🎞️ Video Availability</div>
          <button className="adm-modal__close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="disc-modal-intro">
          <strong>{movie.title}</strong>
          <span>
            Current status: {movie.video?.testStatus || "untested"}
            {movie.video?.testMessage ? ` · ${movie.video.testMessage}` : ""}
          </span>
        </div>

        <div className="adm-form">
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Progressive video URL (MP4 / WebM)</label>
              <input className="adm-input" value={playbackUrl} onChange={(e) => setPlaybackUrl(e.target.value)}
                placeholder="https://…/movie.mp4" />
            </div>
            <div className="adm-field">
              <label className="adm-label">HLS manifest URL (.m3u8)</label>
              <input className="adm-input" value={hlsUrl} onChange={(e) => setHlsUrl(e.target.value)}
                placeholder="https://…/master.m3u8" />
            </div>
          </div>
          <div className="disc-actions-row">
            <button className="adm-btn adm-btn--primary" onClick={save} disabled={busy === "save"}>
              {busy === "save" ? "Saving…" : "Save video source"}
            </button>
            <button className="adm-btn adm-btn--success" onClick={testNow} disabled={busy === "test"}>
              {busy === "test" ? "Testing…" : "▶ Test playback"}
            </button>
          </div>

          <div className="disc-hosting">
            <div className="disc-hosting__title">☁️ Authorized cloud hosting</div>
            <p className={`disc-hosting__notice ${hosting?.configured ? "disc-hosting__notice--ok" : ""}`}>
              {hosting?.notice || "Checking hosting configuration…"}
            </p>
            <div className="disc-hosting__row">
              <input className="adm-input" value={hostUrl} onChange={(e) => setHostUrl(e.target.value)}
                placeholder="Paste a verified video URL to copy to your own hosting" />
              <button className="adm-btn adm-btn--secondary" onClick={hostRemote} disabled={busy === "host" || !hosting?.configured}>
                {busy === "host" ? "Copying…" : "Host from URL"}
              </button>
            </div>
            <div className="disc-hosting__row">
              <input type="file" accept="video/*" className="adm-input" onChange={uploadFile}
                disabled={busy === "upload" || !hosting?.configured} aria-label="Upload video" />
              {busy === "upload" && <span className="disc-muted">Uploading…</span>}
            </div>
            <p className="disc-muted">
              Use your own Cloudinary/Mux account for commercial delivery. The app never assumes a
              public URL is licensed for paid streaming.
            </p>
          </div>
        </div>

        <div className="adm-modal__footer">
          <button type="button" className="adm-btn adm-btn--secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────
   Candidate detail (Internet Archive individual investigation)
   ──────────────────────────────────────────────────────────── */

const CandidateModal = ({ item, onClose, onImport, importing }) => {
  if (!item) return null;
  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-modal adm-modal--lg" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__header">
          <div className="adm-modal__title">🔍 Item Investigation</div>
          <button className="adm-modal__close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="disc-candidate">
          <div className="disc-candidate__poster">
            {item.poster ? <img src={item.poster} alt="" loading="lazy" /> : <span>🎬</span>}
          </div>
          <div className="disc-candidate__body">
            <h3>{item.title}</h3>
            <p className="disc-muted">{providerLabel(item)} · {item.year || "—"} · ID {item.externalId}</p>
            <p className="disc-candidate__desc">{item.description || "No description available."}</p>
            <div className="disc-candidate__pills">
              <Pill tone={item.commercialUseAllowed ? "green" : "red"}>
                {item.commercialUseAllowed ? "Commercial use indicated" : "Not commercially cleared"}
              </Pill>
              <Pill tone={item.license?.requiresAttribution ? "amber" : "neutral"}>
                {item.license?.requiresAttribution ? "Attribution required" : "No attribution flag"}
              </Pill>
              <Pill tone={item.video?.available ? "green" : "red"}>
                {item.video?.available ? "Video file found" : "No playable file"}
              </Pill>
            </div>
            <div className="disc-candidate__facts">
              <div><span>License</span><strong>{item.license?.name || "Unknown"}</strong></div>
              <div><span>License URL</span>
                {item.license?.url
                  ? <a href={item.license.url} target="_blank" rel="noopener noreferrer">{item.license.url}</a>
                  : <strong>—</strong>}
              </div>
              <div><span>Source page</span>
                <a href={item.source?.sourceUrl} target="_blank" rel="noopener noreferrer">Open ↗</a>
              </div>
              <div><span>Creator</span><strong>{item.creator || "—"}</strong></div>
              {item.video?.fileName && <div><span>File</span><strong>{item.video.fileName}</strong></div>}
              {item.collection && <div><span>Collection</span><strong>{item.collection}</strong></div>}
            </div>
            {item.warnings?.length > 0 && (
              <div className="disc-warnings">
                {item.warnings.map((warning, i) => <p key={i}>⚠️ {warning}</p>)}
              </div>
            )}
            {item.files?.length > 0 && (
              <details className="disc-files">
                <summary>Video files in this item ({item.files.length})</summary>
                <ul>
                  {item.files.map((f) => (
                    <li key={f.name}>{f.name} <span>{f.format}</span></li>
                  ))}
                </ul>
              </details>
            )}
            {item.alreadyImported && (
              <p className="disc-warning-text">Already imported as “{item.duplicateOf?.title}”. Duplicates are blocked.</p>
            )}
          </div>
        </div>

        <div className="adm-modal__footer">
          <a className="adm-btn adm-btn--secondary" href={item.source?.sourceUrl} target="_blank" rel="noopener noreferrer">
            Open source ↗
          </a>
          <button className="adm-btn adm-btn--secondary" onClick={onClose}>Cancel</button>
          <button className="adm-btn adm-btn--primary" disabled={item.alreadyImported || importing}
            onClick={() => onImport(item)}>
            {importing ? "Importing…" : item.alreadyImported ? "Already in catalogue" : "Import as pending review"}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────
   Main page
   ──────────────────────────────────────────────────────────── */

const AdminDiscovery = () => {
  const { toast, ToastContainer } = useToast();

  const [section, setSection] = useState("existing");
  const [movies, setMovies] = useState([]);
  const [summary, setSummary] = useState(null);
  const [providers, setProviders] = useState([]);
  const [hosting, setHosting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState("");

  const [provider, setProvider] = useState("wikimedia");
  const [query, setQuery] = useState("short film");
  const [results, setResults] = useState([]);
  const [discovering, setDiscovering] = useState(false);
  const [notice, setNotice] = useState("");
  const [importingId, setImportingId] = useState("");
  const [investigatingId, setInvestigatingId] = useState("");

  const [licenseMovie, setLicenseMovie] = useState(null);
  const [videoMovie, setVideoMovie] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [trailerStatus, setTrailerStatus] = useState(null);
  const [trailerJob, setTrailerJob] = useState(null);
  const [trailerBusyId, setTrailerBusyId] = useState("");

  const loadLibrary = useCallback(async () => {
    try {
      const [library, state, trailers] = await Promise.all([
        api.getMovies("?limit=1000&includeUnpublished=true"),
        api.getDiscoverySummary(),
        api.getTrailerStatus().catch(() => null),
      ]);
      setMovies(library.movies || []);
      setSummary(state.counts || null);
      setProviders(state.providers || []);
      setHosting(state.hosting || null);
      if (trailers) {
        setTrailerStatus(trailers);
        if (trailers.job) setTrailerJob(trailers.job);
      }
    } catch (err) {
      toast(err.message || "Could not load the catalogue.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  // Poll the background backfill while it is running.
  useEffect(() => {
    if (!trailerJob?.running) return undefined;
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const res = await api.getTrailerBackfill();
        if (!alive) return;
        setTrailerJob(res.job);
        if (!res.job?.running) {
          clearInterval(timer);
          await loadLibrary();
        }
      } catch {
        /* keep polling */
      }
    }, 2500);
    return () => { alive = false; clearInterval(timer); };
  }, [trailerJob?.running, loadLibrary]);

  const external = useMemo(() => movies.filter(isExternalMovie), [movies]);
  const existing = useMemo(() => movies.filter((m) => !isExternalMovie(m)), [movies]);

  const lists = useMemo(() => ({
    existing,
    license: external.filter((m) => ["unknown", "needs_review", "metadata-only"].includes(m.license?.status) || !m.license?.commercialUseAllowed),
    video: external,
    pending: external.filter((m) => m.publication?.status === "pending_review"),
    published: external.filter((m) => m.publication?.status === "published"),
    unavailable: external.filter((m) =>
      m.publication?.status === "unavailable" ||
      m.video?.testStatus === "failed" ||
      (m.video && m.video.available === false)
    ),
  }), [external, existing]);

  const counts = {
    existing: summary?.existing ?? lists.existing.length,
    discover: results.length,
    license: summary?.licensePending ?? lists.license.length,
    video: summary?.external ?? lists.video.length,
    pending: summary?.pendingApproval ?? lists.pending.length,
    published: summary?.published ?? lists.published.length,
    unavailable: summary?.unavailable ?? lists.unavailable.length,
  };

  const visible = useMemo(() => {
    const rows = lists[section] || [];
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((m) =>
      `${m.title} ${m.source?.provider || ""} ${m.license?.name || ""}`.toLowerCase().includes(q)
    );
  }, [lists, section, filter]);

  const providerInfo = providers.find((p) => p.id === provider);

  /* ── discovery actions ── */
  const runDiscover = async () => {
    if (!query.trim()) return toast("Enter a search term.", "error");
    if (providerInfo && !providerInfo.ready) return toast(providerInfo.notice, "error");
    setDiscovering(true);
    setNotice("");
    try {
      const res = await api.discoverExternal(
        `?provider=${encodeURIComponent(provider)}&q=${encodeURIComponent(query.trim())}&limit=12`
      );
      setResults(res.items || []);
      setNotice(res.notice || "");
    } catch (err) {
      setResults([]);
      toast(err.message || "Discovery failed.", "error");
    } finally {
      setDiscovering(false);
    }
  };

  const investigateItem = async (item) => {
    setInvestigatingId(item.externalId);
    try {
      const res = await api.investigateExternal({
        provider: item.provider,
        externalId: item.externalId,
        title: item.title,
      });
      setCandidate(res.item);
    } catch (err) {
      toast(err.message || "Could not investigate this item.", "error");
    } finally {
      setInvestigatingId("");
    }
  };

  const importItem = async (item) => {
    setImportingId(item.externalId);
    try {
      const res = await api.importExternal({
        provider: item.provider,
        externalId: item.externalId,
        title: item.title,
      });
      toast(res.message || "Imported as pending review.", "success");
      setCandidate(null);
      setResults((prev) =>
        prev.map((row) => (row.externalId === item.externalId ? { ...row, alreadyImported: true } : row))
      );
      await loadLibrary();
      setSection("pending");
    } catch (err) {
      toast(err.message || "Import failed.", "error");
    } finally {
      setImportingId("");
    }
  };

  /* ── library actions ── */
  const runVideoTest = async (movie) => {
    setBusyId(movie._id);
    try {
      const res = await api.testMovieVideo(movie._id);
      toast(res.message, res.passed ? "success" : "error");
      await loadLibrary();
    } catch (err) {
      toast(err.message || "Playback test failed.", "error");
    } finally { setBusyId(""); }
  };

  const startTrailerBackfill = async () => {
    try {
      const res = await api.startTrailerBackfill({ overwrite: false });
      setTrailerJob(res.job);
      toast("Fetching trailers from TMDB…", "success");
    } catch (err) {
      toast(err.message || "Could not start trailer backfill.", "error");
    }
  };

  const fetchTrailer = async (movie) => {
    setTrailerBusyId(movie._id);
    try {
      const res = await api.fetchMovieTrailer(movie._id);
      toast(`Trailer added: ${res.trailer?.videoName || movie.title}`, "success");
      await loadLibrary();
    } catch (err) {
      toast(err.message || "No trailer was found on TMDB.", "error");
    } finally {
      setTrailerBusyId("");
    }
  };

  const publish = async (movie) => {
    setBusyId(movie._id);
    try {
      const res = await api.publishMovie(movie._id);
      toast(res.message || "Movie published.", "success");
      await loadLibrary();
    } catch (err) {
      toast(err.message || "Publication blocked.", "error");
    } finally { setBusyId(""); }
  };

  const askUnpublish = (movie) => setConfirmState({
    title: "Unpublish movie",
    message: `Remove “${movie.title}” from the public catalogue and return it to pending review?`,
    danger: false,
    async action() {
      const res = await api.unpublishMovie(movie._id);
      toast(res.message || "Movie unpublished.", "success");
    },
  });

  const askReject = (movie) => setConfirmState({
    title: "Reject title",
    message: `Reject “${movie.title}”? It will stay hidden and cannot be published until re-reviewed.`,
    async action() {
      const res = await api.rejectMovie(movie._id, { reason: "Rights could not be verified by admin." });
      toast(res.message || "Movie rejected.", "success");
    },
  });

  const askUnavailable = (movie) => setConfirmState({
    title: "Mark unavailable",
    message: `Mark “${movie.title}” as unavailable? Playback will be disabled until the source is fixed and re-tested.`,
    danger: false,
    async action() {
      const res = await api.markMovieUnavailable(movie._id);
      toast(res.message || "Marked unavailable.", "success");
    },
  });

  const runConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
      await loadLibrary();
    } catch (err) {
      toast(err.message || "Action failed.", "error");
    } finally {
      setConfirmBusy(false);
    }
  };

  /* ── shared controls ── */
  const exportNotice = (
    <div className="disc-banner">
      <span className="disc-banner__icon">🛡️</span>
      <div>
        <strong>Commercially responsible catalogue.</strong> A public metadata record or video URL is not a
        streaming licence. External titles stay hidden until metadata, video, commercial rights, licence terms
        and playback are all verified — and you explicitly publish them.
      </div>
    </div>
  );

  const statusStrip = (
    <div className="disc-status-strip">
      {providers.map((p) => (
        <div key={p.id} className={`disc-provider ${p.ready ? "disc-provider--ready" : "disc-provider--off"}`}>
          <span className="disc-provider__dot" />
          <div>
            <strong>{p.label}</strong>
            <span>{p.ready ? "Ready" : "Awaiting authorization"}</span>
          </div>
        </div>
      ))}
      <div className={`disc-provider ${hosting?.configured ? "disc-provider--ready" : "disc-provider--off"}`}>
        <span className="disc-provider__dot" />
        <div>
          <strong>Cloud video hosting</strong>
          <span>{hosting?.configured ? hosting.provider : "Not configured"}</span>
        </div>
      </div>
    </div>
  );

  const trailerPct = trailerJob?.running
    ? Math.round(((trailerJob.processed || 0) / Math.max(trailerJob.targeted || 1, 1)) * 100)
    : trailerStatus?.counts?.total
      ? Math.round((trailerStatus.counts.withTrailer / trailerStatus.counts.total) * 100)
      : 0;

  return (
    <AdminLayout>
      <ToastContainer />
      {confirmState && (
        <ConfirmModal
          open
          title={confirmState.title}
          message={confirmState.message}
          danger={confirmState.danger !== false}
          onConfirm={runConfirm}
          onCancel={() => setConfirmState(null)}
          loading={confirmBusy}
        />
      )}
      {licenseMovie && (
        <LicenseModal
          movie={licenseMovie}
          onClose={() => setLicenseMovie(null)}
          onSaved={loadLibrary}
          toast={toast}
        />
      )}
      {videoMovie && (
        <VideoModal
          movie={videoMovie}
          hosting={hosting}
          onClose={() => setVideoMovie(null)}
          onSaved={loadLibrary}
          toast={toast}
        />
      )}
      {candidate && (
        <CandidateModal
          item={candidate}
          onClose={() => setCandidate(null)}
          onImport={importItem}
          importing={Boolean(importingId)}
        />
      )}

      <div className="adm-page-header">
        <div className="adm-page-header__left">
          <h1>🌐 Discovery &amp; Compliance</h1>
          <p>Hybrid catalogue · verified external titles · signed subscription playback</p>
        </div>
        <div className="disc-header-actions">
          <Link className="adm-btn adm-btn--secondary" to="/admin/movies">🎬 Movie Management</Link>
          <button className="adm-btn adm-btn--secondary" onClick={loadLibrary}>↻ Refresh</button>
        </div>
      </div>

      {exportNotice}
      {statusStrip}

      {/* ── TMDB trailer enrichment ── */}
      {trailerStatus && (
        <div className="disc-trailer-panel">
          <div className="disc-trailer-panel__head">
            <div className="disc-trailer-panel__title">
              <strong>🎞️ Trailer enrichment</strong>
              <span>
                {trailerStatus.configured ? "TMDB connected" : "TMDB not configured"}
                {" · "}
                {trailerStatus.counts.withTrailer}/{trailerStatus.counts.total} titles have a playable trailer
              </span>
            </div>
            {trailerJob?.running ? (
              <span className="disc-trailer-panel__running">
                Fetching {trailerJob.processed}/{trailerJob.targeted || "…"}…
              </span>
            ) : (
              <button
                className="adm-btn adm-btn--primary adm-btn--sm"
                onClick={startTrailerBackfill}
                disabled={!trailerStatus.configured || trailerStatus.counts.missing === 0}
                title={trailerStatus.configurationError || ""}
              >
                {trailerStatus.counts.missing === 0
                  ? "✓ All trailers ready"
                  : `Fetch ${trailerStatus.counts.missing} missing trailer${trailerStatus.counts.missing === 1 ? "" : "s"}`}
              </button>
            )}
          </div>
          <div className="disc-trailer-panel__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(Math.max(trailerPct, 0), 100)}%` }} />
          </div>
          <div className="disc-trailer-panel__meta">
            <span>{trailerPct}% coverage</span>
            {trailerJob?.running && trailerJob.current && <span>Now: {trailerJob.current}</span>}
            {!trailerJob?.running && trailerJob?.lastResult && (
              <span>
                Last run: {trailerJob.updated} added · {trailerJob.skipped} not found · {trailerJob.failed} failed
              </span>
            )}
            {trailerStatus.configuration?.imageBaseUrl && (
              <span>Image CDN: {trailerStatus.configuration.imageBaseUrl}</span>
            )}
            {trailerStatus.configurationError && (
              <span className="disc-trailer-panel__warn">{trailerStatus.configurationError}</span>
            )}
          </div>
        </div>
      )}

      {/* Section tabs */}
      <div className="disc-tabs" role="tablist">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={section === item.id}
            className={`disc-tab ${section === item.id ? "disc-tab--active" : ""}`}
            onClick={() => { setSection(item.id); setFilter(""); }}
          >
            <span className="disc-tab__icon">{item.icon}</span>
            <span className="disc-tab__label">{item.label}</span>
            <span className="disc-tab__count">{counts[item.id] ?? 0}</span>
          </button>
        ))}
      </div>

      {/* ── Discover External Movies ── */}
      {section === "discover" && (
        <div className="disc-discover">
          <div className="adm-card">
            <div className="disc-discover__controls">
              <div className="adm-field">
                <label className="adm-label">Provider</label>
                <select className="adm-select" value={provider} onChange={(e) => setProvider(e.target.value)}>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}{p.ready ? "" : " (disabled)"}</option>
                  ))}
                </select>
              </div>
              <div className="adm-field" style={{ flex: 1 }}>
                <label className="adm-label">Search</label>
                <input
                  className="adm-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") runDiscover(); }}
                  placeholder="e.g. short film, animation, public domain documentary"
                />
              </div>
              <button className="adm-btn adm-btn--primary" onClick={runDiscover} disabled={discovering || (providerInfo && !providerInfo.ready)}>
                {discovering ? "Searching…" : "🔍 Discover"}
              </button>
            </div>

            {providerInfo && (
              <p className={`disc-provider-note ${providerInfo.ready ? "" : "disc-provider-note--warn"}`}>
                {providerInfo.ready ? "✓ " : "⛔ "}{providerInfo.notice}
              </p>
            )}
            {notice && <p className="disc-muted">{notice}</p>}
          </div>

          {discovering && (
            <div className="disc-result-grid">
              {Array(6).fill(0).map((_, i) => (
                <div key={i} className="disc-result">
                  <div className="adm-skeleton" style={{ width: 90, height: 132 }} />
                  <div style={{ flex: 1 }}>
                    <div className="adm-skeleton" style={{ height: 12, marginBottom: 8 }} />
                    <div className="adm-skeleton" style={{ height: 10, width: "60%", marginBottom: 8 }} />
                    <div className="adm-skeleton" style={{ height: 26, width: "80%" }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!discovering && results.length === 0 && (
            <EmptyState
              icon="🌐"
              title="Search external sources"
              text="Use Wikimedia Commons for freely licensed videos, or investigate Internet Archive items one by one. TMDB stays disabled until commercial authorization is recorded."
            />
          )}

          {!discovering && results.length > 0 && (
            <div className="disc-result-grid">
              {results.map((item) => (
                <div key={`${item.provider}-${item.externalId}`} className="disc-result">
                  <div className="disc-result__poster">
                    {item.poster
                      ? <img src={item.poster} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                      : <span>🎬</span>}
                  </div>
                  <div className="disc-result__body">
                    <h4>{item.title}</h4>
                    <div className="disc-result__meta">{item.year || "—"} · {item.providerLabel || provider}</div>
                    <div className="disc-result__pills">
                      <Pill tone={item.commercialUseAllowed ? "green" : "red"}>
                        {item.commercialUseAllowed ? "Commercial use indicated" : "Not commercially cleared"}
                      </Pill>
                      {item.license?.requiresAttribution && <Pill tone="amber">Attribution</Pill>}
                      {item.needsInvestigation && <Pill tone="amber">Investigate first</Pill>}
                      {item.alreadyImported && <Pill tone="neutral">In catalogue</Pill>}
                    </div>
                    <div className="disc-result__license">{item.license?.name || "License unknown"}</div>
                    <div className="disc-result__actions">
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => investigateItem(item)} disabled={investigatingId === item.externalId}>
                        {investigatingId === item.externalId ? "Checking…" : "🔍 Investigate"}
                      </button>
                      <button className="adm-btn adm-btn--primary adm-btn--sm"
                        onClick={() => importItem(item)}
                        disabled={item.alreadyImported || importingId === item.externalId}>
                        {importingId === item.externalId ? "Importing…" : item.alreadyImported ? "Imported" : "Import"}
                      </button>
                      {item.source?.sourceUrl && (
                        <a className="disc-link" href={item.source.sourceUrl} target="_blank" rel="noopener noreferrer">Source ↗</a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Library sections ── */}
      {section !== "discover" && (
        <>
          <div className="adm-filter-row">
            <div className="adm-search" style={{ flex: 1, maxWidth: 380 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input placeholder="Filter by title, provider or license…" value={filter} onChange={(e) => setFilter(e.target.value)} />
              {filter && (
                <button onClick={() => setFilter("")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer" }}>✕</button>
              )}
            </div>
            <span className="disc-muted">{visible.length} title{visible.length === 1 ? "" : "s"}</span>
          </div>

          {loading && (
            <div className="adm-card">
              {Array(6).fill(0).map((_, i) => (
                <div key={i} className="adm-skeleton" style={{ height: 56, marginBottom: 10 }} />
              ))}
            </div>
          )}

          {!loading && visible.length === 0 && (
            <EmptyState
              icon={SECTIONS.find((s) => s.id === section)?.icon || "🎬"}
              title={`No titles in ${SECTIONS.find((s) => s.id === section)?.label}`}
              text={
                section === "pending"
                  ? "Import an external title to start a compliance review."
                  : section === "license"
                    ? "No licenses are waiting for verification."
                    : "Nothing to show here yet."
              }
            />
          )}

          {!loading && visible.length > 0 && (
            <div className="adm-card">
              <div className="adm-table-wrap">
                <table className="adm-table disc-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Source</th>
                      <th>Status</th>
                      {section === "existing" && <th>Trailer</th>}
                      {section !== "existing" && <th>License</th>}
                      {section !== "existing" && section !== "license" && <th>Video</th>}
                      {section === "pending" && <th>Publication checks</th>}
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((movie) => {
                      const isExternal = isExternalMovie(movie);
                      const pub = movie.publication?.status || "published";
                      return (
                        <tr key={movie._id}>
                          <td>
                            <div className="disc-title-cell">
                              <Thumb movie={movie} />
                              <div>
                                <strong>{movie.title}</strong>
                                <span>{movie.year} · {movie.type === "tv" ? "TV" : "Film"}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="disc-provider-tag">{providerLabel(movie)}</span>
                          </td>
                          <td>
                            <Pill tone={pub === "published" ? "green" : pub === "pending_review" ? "amber" : pub === "rejected" ? "red" : "neutral"}>
                              {pub.replace("_", " ")}
                            </Pill>
                          </td>
                          {section === "existing" && (
                            <td>
                              <Pill tone={hasTrailer(movie) ? "green" : "neutral"}>
                                {hasTrailer(movie) ? "ready" : "missing"}
                              </Pill>
                            </td>
                          )}
                          {section !== "existing" && (
                            <td>
                              <div className="disc-license-cell">
                                <Pill tone={licenseTone(movie.license?.status)}>
                                  {movie.license?.status || "unknown"}
                                </Pill>
                                <span>{licenseLabel(movie)}</span>
                                {movie.license?.requiresAttribution && <em>Attribution required</em>}
                              </div>
                            </td>
                          )}
                          {section !== "existing" && section !== "license" && (
                            <td>
                              <div className="disc-video-cell">
                                <Pill tone={movie.video?.testStatus === "passed" ? "green" : movie.video?.testStatus === "failed" ? "red" : "amber"}>
                                  {movie.video?.testStatus || "untested"}
                                </Pill>
                                <span>{movie.video?.hlsUrl ? "HLS" : movie.video?.playbackUrl ? "MP4/WebM" : "No source"}</span>
                                {movie.video?.testMessage && <em>{movie.video.testMessage}</em>}
                              </div>
                            </td>
                          )}
                          {section === "pending" && (
                            <td><CheckList checks={movie.publicationChecks} /></td>
                          )}
                          <td>
                            <div className="disc-row-actions">
                              <Link className="adm-btn adm-btn--secondary adm-btn--sm" to={`/movie/${movie._id}`} target="_blank" rel="noopener noreferrer">
                                View
                              </Link>

                              {trailerStatus?.configured && (
                                <button
                                  className="adm-btn adm-btn--secondary adm-btn--sm"
                                  onClick={() => fetchTrailer(movie)}
                                  disabled={trailerBusyId === movie._id}
                                  title={hasTrailer(movie) ? "Refresh trailer from TMDB" : "Fetch trailer from TMDB"}
                                >
                                  {trailerBusyId === movie._id
                                    ? "Fetching…"
                                    : hasTrailer(movie)
                                      ? "🎞️ Trailer"
                                      : "➕ Trailer"}
                                </button>
                              )}

                              {isExternal && (
                                <>
                                  <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setLicenseMovie(movie)}>
                                    ⚖️ License
                                  </button>
                                  <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setVideoMovie(movie)}>
                                    🎞️ Video
                                  </button>
                                  <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => runVideoTest(movie)} disabled={busyId === movie._id}>
                                    {busyId === movie._id ? "Testing…" : "▶ Test"}
                                  </button>

                                  {pub === "published" ? (
                                    <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => askUnpublish(movie)}>
                                      Unpublish
                                    </button>
                                  ) : (
                                    <button className="adm-btn adm-btn--success adm-btn--sm"
                                      onClick={() => publish(movie)}
                                      disabled={busyId === movie._id || !movie.publicationChecks?.canPublish}
                                      title={movie.publicationChecks?.canPublish ? "Publish" : (movie.publicationChecks?.missing || []).join(" · ")}>
                                      {busyId === movie._id ? "Working…" : "✅ Publish"}
                                    </button>
                                  )}

                                  {pub !== "rejected" && (
                                    <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => askReject(movie)}>
                                      Reject
                                    </button>
                                  )}
                                  {pub === "published" && (
                                    <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => askUnavailable(movie)}>
                                      Mark unavailable
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
};

export default AdminDiscovery;
