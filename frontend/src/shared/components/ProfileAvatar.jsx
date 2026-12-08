import "./ProfileAvatar.css";
import { ADMIN_AVATAR, DEFAULT_AVATAR } from "./profileAvatars";

const AVATAR_ART = {
  [DEFAULT_AVATAR]: {
    label: "Classic",
    background: "#26354f",
    skin: "#e8b99a",
    hair: "#39271f",
    shirt: "#558b8d",
    hairStyle: "short",
  },
  "avatar-girl-maya": {
    label: "Maya",
    background: "#7d3463",
    skin: "#d89c78",
    hair: "#251a25",
    shirt: "#e45b84",
    hairStyle: "long",
  },
  "avatar-girl-luna": {
    label: "Luna",
    background: "#4b4386",
    skin: "#f0c7a6",
    hair: "#6b3f2a",
    shirt: "#8d7be8",
    hairStyle: "long",
  },
  "avatar-boy-aarav": {
    label: "Aarav",
    background: "#176b7b",
    skin: "#bd805f",
    hair: "#211b19",
    shirt: "#42a7ac",
    hairStyle: "short",
  },
  "avatar-boy-kai": {
    label: "Kai",
    background: "#3e654f",
    skin: "#f0c7a6",
    hair: "#68412e",
    shirt: "#8bb66b",
    hairStyle: "short",
  },
  [ADMIN_AVATAR]: {
    label: "Administrator",
    background: "#67451c",
    skin: "#d9a782",
    hair: "#25232c",
    shirt: "#26395b",
    hairStyle: "short",
    admin: true,
  },
};

const initialsOf = (value, name) => {
  if (value && value.length <= 3) return value.toUpperCase();
  return name?.trim().split(/\s+/).filter(Boolean).map(part => part[0]).join("").slice(0, 2).toUpperCase() || "F";
};

const ProfileAvatar = ({ value, name = "", className = "", animated = false }) => {
  const art = AVATAR_ART[value];
  const classes = ["profile-avatar", animated && "profile-avatar--animated", className].filter(Boolean).join(" ");

  if (!art) {
    return (
      <span className={classes} role="img" aria-label={`${name || "Profile"} avatar`}>
        <span className="profile-avatar__initials">{initialsOf(value, name)}</span>
      </span>
    );
  }

  return (
    <span className={classes} role="img" aria-label={`${name || art.label} avatar`}>
      <svg className="profile-avatar__svg" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="40" fill={art.background} />
        <g className="profile-avatar__art">
          <path d="M8 80c2-17 13-25 32-25s30 8 32 25H8Z" fill={art.shirt} />
          <path d="M32 49h16v15H32z" fill={art.skin} />
          {art.hairStyle === "long" ? (
            <path d="M19 38c-3-17 6-27 21-27s25 10 21 29l4 28-12-5-3-21H29l-4 22-12 5 6-31Z" fill={art.hair} />
          ) : (
            <path d="M20 39c-3-17 5-28 20-28s24 10 20 29l-5 14H25Z" fill={art.hair} />
          )}
          <circle cx="25" cy="39" r="4" fill={art.skin} />
          <circle cx="55" cy="39" r="4" fill={art.skin} />
          <ellipse cx="40" cy="37" rx="15" ry="18" fill={art.skin} />
          <path d="M24 33c1-14 8-21 17-21s16 7 16 20c-5-5-10-6-15-9-4 6-10 9-18 10Z" fill={art.hair} />
          <path d="M33 38h.5m13 0h.5" stroke="#38231e" strokeWidth="3" strokeLinecap="round" />
          <path d="M37 47c2 2 4 2 6 0" fill="none" stroke="#9e514c" strokeWidth="1.8" strokeLinecap="round" />
          {art.admin && (
            <path d="m29 15-3-9 9 5 5-9 5 9 9-5-3 9Z" fill="#ffd66b" stroke="#fff0b0" strokeWidth="1.5" strokeLinejoin="round" />
          )}
        </g>
      </svg>
    </span>
  );
};

export default ProfileAvatar;
