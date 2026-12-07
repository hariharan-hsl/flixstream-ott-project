import { Link } from "react-router-dom";
import "./FlixLogo.css";

/**
 * FlixStream Premium Logo Component
 * Full SVG inline logo — no external dependencies
 * size: "sm" | "md" | "lg" | "xl"
 * variant: "full" (icon + wordmark) | "icon" (icon only) | "wordmark" (text only)
 */
const FlixLogo = ({ size = "md", linkTo = "/", className = "", variant = "full" }) => {
  return (
    <Link
      to={linkTo}
      className={`flix-logo flix-logo--${size} flix-logo--${variant} ${className}`}
      aria-label="FlixStream Home"
    >
      {/* ── Icon Mark ── */}
      {variant !== "wordmark" && (
        <div className="flix-logo__icon">
          <svg
            className="flix-logo__svg"
            viewBox="0 0 56 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              {/* Main red gradient */}
              <linearGradient id="flixG1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%"   stopColor="#ff2d2d" />
                <stop offset="100%" stopColor="#8b0000" />
              </linearGradient>
              {/* Shine gradient */}
              <linearGradient id="flixShine" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%"   stopColor="rgba(255,255,255,0.25)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
              {/* Glow filter */}
              <filter id="flixGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {/* Clip path for rounded rect */}
              <clipPath id="flixClip">
                <rect x="2" y="2" width="52" height="52" rx="14" ry="14" />
              </clipPath>
            </defs>

            {/* Background rounded rect */}
            <rect x="2" y="2" width="52" height="52" rx="14" ry="14" fill="#0a0a0f" />

            {/* Red gradient fill */}
            <rect x="2" y="2" width="52" height="22" rx="14" ry="14" fill="url(#flixG1)" clipPath="url(#flixClip)" />
            <rect x="2" y="18" width="52" height="22" fill="url(#flixG1)" />
            {/* Bottom dark fade */}
            <rect x="2" y="32" width="52" height="22" rx="14" ry="14" fill="#1a0000" clipPath="url(#flixClip)" />

            {/* Shine overlay */}
            <rect x="2" y="2" width="52" height="28" rx="14" ry="14" fill="url(#flixShine)" clipPath="url(#flixClip)" />

            {/* Film strip holes (left) */}
            <rect x="5" y="10" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />
            <rect x="5" y="22" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />
            <rect x="5" y="34" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />

            {/* Film strip holes (right) */}
            <rect x="46" y="10" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />
            <rect x="46" y="22" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />
            <rect x="46" y="34" width="5" height="8" rx="2" fill="rgba(0,0,0,0.5)" />

            {/* TV screen shape */}
            <rect x="13" y="14" width="30" height="22" rx="3" fill="#0a0a0f" opacity="0.7" />

            {/* Play triangle — bright white */}
            <path d="M22 20 L22 34 L36 27 Z" fill="white" filter="url(#flixGlow)" />

            {/* TV stand */}
            <rect x="24" y="37" width="8" height="3" rx="1.5" fill="#e50914" />
            <rect x="20" y="40" width="16" height="2.5" rx="1.25" fill="#e50914" />

            {/* TV antenna left */}
            <line x1="23" y1="13" x2="18" y2="6" stroke="#ff4444" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="17.5" cy="5.5" r="2" fill="#ff2d2d" />

            {/* TV antenna right */}
            <line x1="33" y1="13" x2="38" y2="6" stroke="#ff4444" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="38.5" cy="5.5" r="2" fill="#ff2d2d" />

            {/* Outer border glow */}
            <rect x="2" y="2" width="52" height="52" rx="14" ry="14"
              fill="none" stroke="rgba(229,9,20,0.4)" strokeWidth="1.5" />
          </svg>
        </div>
      )}

      {/* ── Wordmark ── */}
      {variant !== "icon" && (
        <div className="flix-logo__wordmark">
          <div className="flix-logo__name">
            <span className="flix-logo__flix">Flix</span>
            <span className="flix-logo__stream">Stream</span>
          </div>
          {size !== "sm" && (
            <div className="flix-logo__tagline">
              <span>STREAM</span>
              <span className="flix-logo__tagline-dot">●</span>
              <span>ENJOY</span>
              <span className="flix-logo__tagline-dot">●</span>
              <span>ANYTIME</span>
            </div>
          )}
        </div>
      )}
    </Link>
  );
};

export default FlixLogo;
