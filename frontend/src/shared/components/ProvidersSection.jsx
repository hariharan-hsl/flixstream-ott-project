import { useRef, useEffect, useState } from "react";
import "./ProvidersSection.css";

/* ══════════════════════════════════════════════════════
   All streaming provider logos as inline SVG
   No external image URLs needed — always renders
══════════════════════════════════════════════════════ */

const NetflixLogo = () => (
  <svg viewBox="0 0 111 30" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <path d="M15.337 29.747L10.308 16.03v13.717H5V.253h5.308l5.029 13.717V.253H20.645v29.494h-5.308zM22.837.253h15.337v5.029H28.166v7.544h7.544v5.029h-7.544v6.892h10.009v5.029H22.837V.253zM46.374.253h5.308v24.465h8.196v5.029H46.374V.253zM70.561 5.282V29.747h-5.308V5.282H59.9V.253h16.015v5.029h-5.354zM79.408.253h5.308v29.494h-5.308V.253zM89.417.253h5.308l6.339 18.42V.253h5.308v29.494h-5.308L94.725 11.33v18.417h-5.308V.253z" fill="#E50914"/>
  </svg>
);

const PrimeVideoLogo = () => (
  <svg viewBox="0 0 603 182" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="10" y="130" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="130" fill="#00A8E1">prime</text>
    <text x="10" y="175" fontFamily="Arial,sans-serif" fontWeight="400" fontSize="45" fill="#ffffff" letterSpacing="8">video</text>
    <path d="M555 20 Q580 10 595 30 Q610 50 590 65 L555 20Z" fill="#00A8E1" opacity="0.8"/>
  </svg>
);

const AppleTVLogo = () => (
  <svg viewBox="0 0 200 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="10" y="42" fontFamily="Arial,sans-serif" fontWeight="300" fontSize="40" fill="#ffffff" letterSpacing="-1">Apple TV</text>
    <text x="172" y="28" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="22" fill="#ffffff">+</text>
  </svg>
);

const DisneyPlusLogo = () => (
  <svg viewBox="0 0 200 70" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Disney wordmark approximation */}
    <text x="8" y="48" fontFamily="Georgia,serif" fontWeight="900" fontSize="46" fill="#ffffff" fontStyle="italic">Disney</text>
    {/* Plus badge */}
    <rect x="150" y="8" width="42" height="28" rx="6" fill="#113ccf"/>
    <text x="158" y="30" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="22" fill="#ffffff">+</text>
  </svg>
);

const HuluLogo = () => (
  <svg viewBox="0 0 120 50" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="40" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="44" fill="#1CE783" letterSpacing="-2">hulu</text>
  </svg>
);

const HBOMaxLogo = () => (
  <svg viewBox="0 0 160 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="45" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="48" fill="#ffffff" letterSpacing="-1">HBO</text>
    <rect x="110" y="10" width="44" height="30" rx="6" fill="#702bc6"/>
    <text x="118" y="32" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="20" fill="#ffffff">Max</text>
  </svg>
);

const PeacockLogo = () => (
  <svg viewBox="0 0 170 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Coloured feather dots */}
    <circle cx="12" cy="22" r="6" fill="#e50914"/>
    <circle cx="26" cy="14" r="6" fill="#f5a623"/>
    <circle cx="40" cy="10" r="6" fill="#21d07a"/>
    <circle cx="54" cy="14" r="6" fill="#1a6ef5"/>
    <circle cx="68" cy="22" r="6" fill="#9333ea"/>
    <circle cx="40" cy="30" r="4" fill="#ffffff"/>
    <text x="8" y="56" fontFamily="Arial,sans-serif" fontWeight="700" fontSize="20" fill="#ffffff">Peacock</text>
  </svg>
);

const ParamountLogo = () => (
  <svg viewBox="0 0 170 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Mountain peak */}
    <path d="M60 8 L48 28 L72 28 Z" fill="#0064ff"/>
    <text x="8" y="52" fontFamily="Arial,sans-serif" fontWeight="700" fontSize="22" fill="#ffffff" letterSpacing="-0.5">Paramount</text>
    <rect x="148" y="34" width="18" height="16" rx="4" fill="#0064ff"/>
    <text x="152" y="47" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="14" fill="#ffffff">+</text>
  </svg>
);

const CrunchyrollLogo = () => (
  <svg viewBox="0 0 190 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Orange circle icon */}
    <circle cx="22" cy="30" r="18" fill="#F47521"/>
    <circle cx="22" cy="30" r="11" fill="#0a0a0f"/>
    <circle cx="22" cy="30" r="6" fill="#F47521"/>
    <text x="48" y="40" fontFamily="Arial,sans-serif" fontWeight="700" fontSize="20" fill="#F47521" letterSpacing="-0.5">Crunchyroll</text>
  </svg>
);

const MubiLogo = () => (
  <svg viewBox="0 0 120 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Three dots */}
    <circle cx="20" cy="30" r="10" fill="#4de8b2"/>
    <circle cx="45" cy="30" r="10" fill="#4de8b2" opacity="0.75"/>
    <circle cx="70" cy="30" r="10" fill="#4de8b2" opacity="0.5"/>
    <text x="88" y="40" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="28" fill="#4de8b2">i</text>
  </svg>
);

const SonyLivLogo = () => (
  <svg viewBox="0 0 140 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="42" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="40" fill="#ffffff" letterSpacing="-1">SONY</text>
    <rect x="94" y="10" width="40" height="28" rx="6" fill="#e50914"/>
    <text x="100" y="30" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="18" fill="#ffffff">LIV</text>
  </svg>
);

const ZEE5Logo = () => (
  <svg viewBox="0 0 110 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="48" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="52" fill="#8B2FC9" letterSpacing="-2">ZEE</text>
    <text x="88" y="40" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="32" fill="#ffffff">5</text>
  </svg>
);

const AmazonMXLogo = () => (
  <svg viewBox="0 0 170 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="38" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="32" fill="#ffffff">Amazon</text>
    <text x="5" y="58" fontFamily="Arial,sans-serif" fontWeight="700" fontSize="20" fill="#00A8E1" letterSpacing="1">MX Player</text>
  </svg>
);

const JioCinemaLogo = () => (
  <svg viewBox="0 0 150 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    {/* Jio gradient circle */}
    <defs>
      <linearGradient id="jioGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0070c9"/>
        <stop offset="100%" stopColor="#00c5ff"/>
      </linearGradient>
    </defs>
    <circle cx="22" cy="28" r="18" fill="url(#jioGrad)"/>
    <text x="12" y="34" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="16" fill="#ffffff">Jio</text>
    <text x="46" y="40" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="28" fill="#00c5ff" letterSpacing="-0.5">Cinema</text>
  </svg>
);

const HoiChoiLogo = () => (
  <svg viewBox="0 0 140 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <rect x="4" y="8" width="132" height="44" rx="8" fill="#e50914"/>
    <text x="14" y="42" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="30" fill="#ffffff" letterSpacing="1">HoiChoi</text>
  </svg>
);

const ErosNowLogo = () => (
  <svg viewBox="0 0 140 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="pcard__svg-logo">
    <text x="5" y="40" fontFamily="Arial,sans-serif" fontWeight="900" fontSize="34" fill="#ff6600" letterSpacing="-1">Eros</text>
    <text x="82" y="40" fontFamily="Arial,sans-serif" fontWeight="700" fontSize="34" fill="#ffffff">Now</text>
  </svg>
);

/* ══════════════════════════════════════════════════════
   Provider Data — all with inline SVG logos
══════════════════════════════════════════════════════ */
const PROVIDERS = [
  { id:1,  name:"Netflix",      bg:"#141414",  accentColor:"#e50914",  Logo: NetflixLogo },
  { id:2,  name:"Prime Video",  bg:"#003087",  accentColor:"#00a8e1",  Logo: PrimeVideoLogo },
  { id:3,  name:"Apple TV+",    bg:"#1c1c1e",  accentColor:"#ffffff",  Logo: AppleTVLogo },
  { id:4,  name:"Disney+",      bg:"#040714",  accentColor:"#113ccf",  Logo: DisneyPlusLogo },
  { id:5,  name:"Hulu",         bg:"#0a0a0a",  accentColor:"#1ce783",  Logo: HuluLogo },
  { id:6,  name:"HBO Max",      bg:"#0d0120",  accentColor:"#702bc6",  Logo: HBOMaxLogo },
  { id:7,  name:"Peacock",      bg:"#000000",  accentColor:"#ffffff",  Logo: PeacockLogo },
  { id:8,  name:"Paramount+",   bg:"#000b2e",  accentColor:"#0064ff",  Logo: ParamountLogo },
  { id:9,  name:"Crunchyroll",  bg:"#111111",  accentColor:"#f47521",  Logo: CrunchyrollLogo },
  { id:10, name:"Mubi",         bg:"#021928",  accentColor:"#4de8b2",  Logo: MubiLogo },
  { id:11, name:"Sony LIV",     bg:"#0a0a0a",  accentColor:"#e50914",  Logo: SonyLivLogo },
  { id:12, name:"ZEE5",         bg:"#1a0a2e",  accentColor:"#8b2fc9",  Logo: ZEE5Logo },
  { id:13, name:"MX Player",    bg:"#001a33",  accentColor:"#00a8e1",  Logo: AmazonMXLogo },
  { id:14, name:"JioCinema",    bg:"#000b1e",  accentColor:"#00c5ff",  Logo: JioCinemaLogo },
  { id:15, name:"HoiChoi",      bg:"#1a0000",  accentColor:"#e50914",  Logo: HoiChoiLogo },
  { id:16, name:"Eros Now",     bg:"#1a0a00",  accentColor:"#ff6600",  Logo: ErosNowLogo },
];

export const ProviderBrandMarks = ({ names = ["Netflix", "Prime Video", "Disney+", "Apple TV+", "HBO Max"] }) => (
  <div className="page__hero-logos" aria-label={`Streaming platforms: ${names.join(", ")}`}>
    {PROVIDERS.filter(provider => names.includes(provider.name)).map(provider => (
      <span className="page__hero-logo" key={provider.id} title={provider.name}>
        <provider.Logo />
      </span>
    ))}
  </div>
);

const ALL = [...PROVIDERS, ...PROVIDERS, ...PROVIDERS];

/* ══════════════════════════════════════════════════════
   ProvidersSection component
══════════════════════════════════════════════════════ */
const ProvidersSection = () => {
  const trackRef   = useRef(null);
  const staticWrapRef = useRef(null);
  const staticRowRef = useRef(null);
  const animRef    = useRef(null);
  const posRef     = useRef(0);
  const pausedRef  = useRef(false);
  const [hovered,  setHovered]  = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const track = trackRef.current;
    const mobileWrap = staticWrapRef.current;
    const mobileRow = staticRowRef.current;
    if (!track || !mobileWrap || !mobileRow) return;

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMq = window.matchMedia("(max-width: 768px)");
    let loopWidth = 0;

    const measureLoop = (row) => {
      const first = row.children[0];
      const nextCopy = row.children[PROVIDERS.length];
      if (first && nextCopy) {
        return nextCopy.getBoundingClientRect().left - first.getBoundingClientRect().left;
      }
      return 0;
    };

    const animate = () => {
      if (!pausedRef.current) {
        if (mobileMq.matches) {
          mobileWrap.scrollLeft += 0.6;
          if (mobileWrap.scrollLeft >= loopWidth * 2) mobileWrap.scrollLeft -= loopWidth;
        } else {
          posRef.current -= 0.6;
          if (posRef.current <= -(loopWidth * 2)) posRef.current = -loopWidth;
          if (posRef.current >= 0) posRef.current = -loopWidth;
          track.style.transform = `translateX(${posRef.current}px)`;
        }
      }
      animRef.current = requestAnimationFrame(animate);
    };

    const configure = () => {
      cancelAnimationFrame(animRef.current);
      loopWidth = measureLoop(mobileMq.matches ? mobileRow : track);
      if (!loopWidth) return;

      if (mobileMq.matches) {
        track.style.transform = "none";
        mobileWrap.scrollLeft = 0;
      } else {
        mobileWrap.scrollLeft = 0;
        posRef.current = -loopWidth;
        track.style.transform = `translateX(${posRef.current}px)`;
      }
      if (!reducedMq.matches) animRef.current = requestAnimationFrame(animate);
    };

    configure();
    reducedMq.addEventListener("change", configure);
    mobileMq.addEventListener("change", configure);

    return () => {
      cancelAnimationFrame(animRef.current);
      reducedMq.removeEventListener("change", configure);
      mobileMq.removeEventListener("change", configure);
    };
  }, []);

  return (
    <section className="providers">
      {/* ── Header ── */}
      <div className="providers__header">
        <div className="providers__title-wrap">
          <div className="providers__accent" />
          <h2 className="providers__title">Streaming Providers</h2>
          <span className="providers__sep">|</span>
          <span className="providers__count">{PROVIDERS.length} Platforms</span>
        </div>
        <div className="providers__arrows">
          <button className="providers__arrow-btn"
            onClick={() => { if(trackRef.current) posRef.current += 500; }}
            aria-label="Scroll left">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </button>
          <button className="providers__arrow-btn"
            onClick={() => { if(trackRef.current) posRef.current -= 500; }}
            aria-label="Scroll right">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 18l6-6-6-6"/>
            </svg>
          </button>
        </div>
      </div>

      {/* ── Auto-scroll infinite strip ── */}
      <div
        className="providers__viewport"
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => { pausedRef.current = false; setHovered(null); }}
        onFocusCapture={() => { pausedRef.current = true; }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) pausedRef.current = false;
        }}
      >
        <div className="providers__fade providers__fade--l" />
        <div className="providers__track" ref={trackRef}>
          {ALL.map((p, i) => (
            <ProviderCard
              key={`${p.id}-${i}`}
              provider={p}
              active={hovered === i || selected === p.id}
              onEnter={() => setHovered(i)}
              onLeave={() => setHovered(null)}
              onClick={() => setSelected(selected === p.id ? null : p.id)}
            />
          ))}
        </div>
        <div className="providers__fade providers__fade--r" />
      </div>

      {/* ── Static scrollable row for smaller screens ── */}
      <div
        className="providers__static-wrap"
        ref={staticWrapRef}
        onTouchStart={() => { pausedRef.current = true; }}
        onTouchEnd={() => { pausedRef.current = false; }}
        onTouchCancel={() => { pausedRef.current = false; }}
        onFocusCapture={() => { pausedRef.current = true; }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) pausedRef.current = false;
        }}
      >
        <div className="providers__static-row" ref={staticRowRef}>
          {ALL.map((p, i) => (
            <ProviderCard key={`${p.id}-${i}`} provider={p}
              active={selected === p.id}
              hidden={i >= PROVIDERS.length}
              onClick={() => setSelected(selected === p.id ? null : p.id)} />
          ))}
        </div>
      </div>
    </section>
  );
};

/* ── Individual provider card ── */
const ProviderCard = ({ provider: p, active, onEnter, onLeave, onClick, hidden = false }) => (
  <button
    className={`pcard ${active ? "pcard--active" : ""}`}
    style={{ "--p-bg": p.bg, "--p-accent": p.accentColor }}
    aria-hidden={hidden || undefined}
    tabIndex={hidden ? -1 : undefined}
    onMouseEnter={onEnter}
    onMouseLeave={onLeave}
    onClick={onClick}
    aria-label={`Watch on ${p.name}`}
  >
    <div className="pcard__inner">
      <p.Logo />
      {/* glow on hover */}
      <div className="pcard__glow" />
    </div>
    <span className="pcard__name">{p.name}</span>
  </button>
);

export default ProvidersSection;
