import { useState } from "react";
import { Link } from "react-router-dom";
import FlixLogo from "../../shared/components/FlixLogo";
import api from "../../shared/services/api";
import "./Auth.css";

const ForgotPassword = () => {
  const [email,   setEmail]   = useState("");
  const [step,    setStep]    = useState("email"); // email | sent
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address."); return;
    }
    setLoading(true);
    try {
      await api.forgotPassword({ email: email.trim() });
      setStep("sent");
    } catch (err) {
      setError(err.message || "Could not process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-page__bg">
        <div className="auth-page__bg-grid"/>
        <div className="auth-page__bg-glow auth-page__bg-glow--1"/>
        <div className="auth-page__bg-glow auth-page__bg-glow--2"/>
      </div>

      <div className="auth-container">
        <div className="auth-logo-wrap"><FlixLogo size="lg" linkTo="/"/></div>

        <div className="auth-card">
          {step === "email" ? (
            <>
              <div className="auth-card__header">
                <div className="auth-card__icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                </div>
                <h1 className="auth-card__title">Forgot Password?</h1>
                <p className="auth-card__subtitle">
                  Enter your registered email and we'll send you a reset link.
                </p>
              </div>

              {error && (
                <div className="auth-alert auth-alert--error">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label className="auth-label">Email Address</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                      <polyline points="22,6 12,13 2,6"/>
                    </svg>
                    <input
                      type="email" placeholder="your@email.com"
                      value={email} onChange={e => setEmail(e.target.value)}
                      className="auth-input" autoComplete="email"
                    />
                  </div>
                </div>

                <button type="submit" className="auth-submit-btn" disabled={loading}>
                  {loading ? <span className="auth-spinner"/> : "Send Reset Link"}
                </button>
              </form>

              <p className="auth-card__footer">
                Remember your password?{" "}
                <Link to="/signin" className="auth-card__footer-link">Sign in →</Link>
              </p>
            </>
          ) : (
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:64, marginBottom:16 }}>📧</div>
              <h2 style={{ fontSize:22, fontWeight:900, color:"#fff", marginBottom:8 }}>
                Check Your Email
              </h2>
              <p style={{ fontSize:14, color:"rgba(255,255,255,0.5)", lineHeight:1.6, marginBottom:24 }}>
                If <strong style={{ color:"#fff" }}>{email}</strong> is registered with FlixStream,
                you'll receive a password reset link shortly.
              </p>
              <div style={{ background:"rgba(33,208,122,0.08)", border:"1px solid rgba(33,208,122,0.2)", borderRadius:12, padding:"14px 18px", marginBottom:24, fontSize:13, color:"rgba(255,255,255,0.5)" }}>
                💡 If you don't see the email within a few minutes, check spam or contact support@flixstream.in.
              </div>
              <Link to="/signin" className="auth-submit-btn" style={{ display:"flex", justifyContent:"center" }}>
                Back to Sign In
              </Link>
            </div>
          )}
        </div>

        <Link to="/" className="auth-back-home">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 5l-7 7 7 7"/>
          </svg>
          Back to Home
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
