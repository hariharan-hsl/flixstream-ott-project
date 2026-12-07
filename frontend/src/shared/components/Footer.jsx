import { Link } from "react-router-dom";
import FlixLogo from "./FlixLogo";
import "./Footer.css";

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer__inner">
        {/* Top */}
        <div className="footer__top">
          <div className="footer__brand">
            <FlixLogo size="md" linkTo="/" />
            <p className="footer__tagline">
              Discover the best movies &amp; TV shows across all streaming platforms.
              Stream smarter, anytime, anywhere.
            </p>
            <div className="footer__socials">
              {[
                { label: "Twitter",   icon: "𝕏",  href: "#" },
                { label: "Instagram", icon: "◎",  href: "#" },
                { label: "YouTube",   icon: "▶",  href: "#" },
                { label: "Discord",   icon: "◈",  href: "#" },
              ].map(s => (
                <a key={s.label} href={s.href} className="footer__social" aria-label={s.label}>
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          <div className="footer__cols">
            <div className="footer__col">
              <h4>Discover</h4>
              <ul>
                <li><Link to="/movies">Movies</Link></li>
                <li><Link to="/tv">TV Shows</Link></li>
                <li><Link to="/trending">Trending</Link></li>
                <li><Link to="/top-rated">Top Rated</Link></li>
              </ul>
            </div>
            <div className="footer__col">
              <h4>Platforms</h4>
              <ul>
                {["Netflix", "Disney+", "HBO Max", "Prime Video", "Apple TV+"].map(p => (
                  <li key={p}><a href="#">{p}</a></li>
                ))}
              </ul>
            </div>
            <div className="footer__col">
              <h4>Genres</h4>
              <ul>
                {["Action", "Drama", "Comedy", "Sci-Fi", "Horror", "Thriller"].map(g => (
                  <li key={g}><Link to="/movies">{g}</Link></li>
                ))}
              </ul>
            </div>
            <div className="footer__col">
              <h4>Account</h4>
              <ul>
                <li><Link to="/signin">Sign In</Link></li>
                <li><Link to="/signup">Create Account</Link></li>
                <li><Link to="/pricing">Pricing Plans</Link></li>
                <li><Link to="/profile">My Profile</Link></li>
                <li><a href="#">Help &amp; FAQ</a></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Plans strip */}
        <div className="footer__plans">
          {[
            { label: "Basic",    color: "#f5a623", price: "₹149/mo",  icon: "🎬" },
            { label: "Standard", color: "#1a6ef5", price: "₹499/mo",  icon: "📺" },
            { label: "Premium",  color: "#21d07a", price: "₹699/mo",  icon: "👑" },
          ].map(plan => (
            <Link to="/pricing" key={plan.label} className="footer__plan-chip"
              style={{ "--chip-color": plan.color }}>
              <span>{plan.icon}</span>
              <span className="footer__plan-chip-name">{plan.label}</span>
              <span className="footer__plan-chip-price">{plan.price}</span>
            </Link>
          ))}
        </div>

        <div className="footer__divider" />

        {/* Bottom */}
        <div className="footer__bottom">
          <p>© 2026 FlixStream. All rights reserved.</p>
          <p className="footer__bottom-note">
            Movie data &amp; images courtesy of{" "}
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>.
            For educational purposes only.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
