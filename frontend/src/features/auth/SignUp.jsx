import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import api from "../../shared/services/api";
import FlixLogo from "../../shared/components/FlixLogo";
import ProfileAvatar from "../../shared/components/ProfileAvatar";
import { AVATAR_OPTIONS, DEFAULT_AVATAR } from "../../shared/components/profileAvatars";
import "./Auth.css";

const SignUp = () => {
  const navigate         = useNavigate();
  const { signUp, user } = useAuth();

  const [step,     setStep]     = useState(1); // 1=form 3=success (plan selection removed)
  const [form,     setForm]     = useState({
    name: "", email: "", phone: "", password: "", confirm: "", terms: false, avatar: DEFAULT_AVATAR,
  });
  const [errors,   setErrors]   = useState({});
  const [showPwd,  setShowPwd]  = useState(false);
  const [showConf, setShowConf] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [apiErr,   setApiErr]   = useState("");
  const [pwdStr,   setPwdStr]   = useState(0); // 0-4
  const [signupNoticeStatus, setSignupNoticeStatus] = useState("idle");

  useEffect(() => { if (user && step !== 3) navigate("/", { replace: true }); }, [user, step]);

  /* password strength */
  useEffect(() => {
    const p = form.password;
    let s = 0;
    if (p.length >= 8)             s++;
    if (/[A-Z]/.test(p))           s++;
    if (/[0-9]/.test(p))           s++;
    if (/[^A-Za-z0-9]/.test(p))    s++;
    setPwdStr(s);
  }, [form.password]);

  const PWD_LABELS = ["", "Weak", "Fair", "Good", "Strong"];
  const PWD_COLORS = ["", "#e54040", "#d2a30e", "#1a6ef5", "#21d07a"];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    setErrors(er => ({ ...er, [name]: "" }));
    setApiErr("");
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim())    e.name    = "Full name is required.";
    if (!form.email.trim())   e.email   = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Enter a valid email.";
    if (!form.phone.trim())   e.phone   = "Phone number is required.";
    else if (!/^\+?[\d\s\-()]{7,15}$/.test(form.phone)) e.phone = "Enter a valid phone number.";
    if (!form.password)       e.password = "Password is required.";
    else if (form.password.length < 8) e.password = "Password must be at least 8 characters.";
    if (form.password !== form.confirm) e.confirm = "Passwords do not match.";
    if (!form.terms)          e.terms   = "You must accept the Terms & Conditions.";
    return e;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    setApiErr("");
    const result = await signUp({
      name: form.name, email: form.email, phone: form.phone,
      password: form.password, confirm: form.confirm, avatar: form.avatar,
    });
    if (!result.ok) {
      setLoading(false);
      setApiErr(result.error);
      return;
    }

    setSignupNoticeStatus("sending");
    setStep(3);
    setLoading(false);
    try {
      await api.sendSignupNotification({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      setSignupNoticeStatus("sent");
    } catch {
      setSignupNoticeStatus("failed");
    }
  };

  /* ── Step 3: Success ── */
  if (step === 3) {
    return (
      <div className="auth-page">
        <div className="auth-page__bg">
          <div className="auth-page__bg-grid" />
          <div className="auth-page__bg-glow auth-page__bg-glow--1" />
          <div className="auth-page__bg-glow auth-page__bg-glow--2" />
        </div>
        <div className="auth-container">
          <FlixLogo size="lg" linkTo="/" className="auth-logo-wrap" />
          <div className="auth-card auth-card--success">
            <ProfileAvatar value={form.avatar} name={form.name} className="auth-success-avatar" />
            <div className="auth-success-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <h2 className="auth-success-title">You're all set! 🎉</h2>
            <p className="auth-success-sub">
              Welcome to <strong>FlixStream</strong>, {form.name.split(" ")[0]}!<br/>
              Your account is ready on the <strong style={{ color: "#f5a623" }}>Basic</strong> plan —
              upgrade to <strong style={{ color: "#1a6ef5" }}>Standard</strong> or{" "}
              <strong style={{ color: "#21d07a" }}>Premium</strong> anytime from Pricing.
            </p>
            {signupNoticeStatus !== "idle" && (
              <p
                className={`auth-notification-status auth-notification-status--${signupNoticeStatus}`}
                role={signupNoticeStatus === "failed" ? "alert" : "status"}
                aria-live="polite"
              >
                {signupNoticeStatus === "sending" && "Sending signup notification…"}
                {signupNoticeStatus === "sent" && "Signup notification sent."}
                {signupNoticeStatus === "failed" && "Your account was created, but the signup notification could not be sent."}
              </p>
            )}
            <button className="auth-submit-btn" onClick={() => navigate("/")}>
              Start Watching →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-page__bg">
        <div className="auth-page__bg-grid" />
        <div className="auth-page__bg-glow auth-page__bg-glow--1" />
        <div className="auth-page__bg-glow auth-page__bg-glow--2" />
      </div>

      <div className="auth-container auth-container--wide">
        <div className="auth-logo-wrap">
          <FlixLogo size="lg" linkTo="/" />
        </div>

        {/* Step indicator */}
        <div className="auth-steps">
          {["Account Details", "Done"].map((label, i) => (
            <div key={i} className={`auth-step ${step > i + 1 ? "auth-step--done" : ""} ${step === i + 1 ? "auth-step--active" : ""}`}>
              <div className="auth-step__dot">
                {step > i + 1 ? (
                  <svg viewBox="0 0 12 10" fill="none">
                    <polyline points="1,5 4.5,8.5 11,1" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <span>{i + 1}</span>
                )}
              </div>
              <span className="auth-step__label">{label}</span>
              {i < 1 && <div className={`auth-step__line ${step > i + 1 ? "auth-step__line--done" : ""}`} />}
            </div>
          ))}
        </div>

        <div className="auth-card">
          {/* ── Step 1: Details ── */}
          {step === 1 && (
            <>
              <div className="auth-card__header">
                <div className="auth-card__icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                </div>
                <h1 className="auth-card__title">Create Account</h1>
                <p className="auth-card__subtitle">Join millions streaming with FlixStream</p>
              </div>

              {apiErr && (
                <div className="auth-alert auth-alert--error">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {apiErr}
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {/* Full Name */}
                <div className={`auth-field ${errors.name ? "auth-field--error" : ""}`}>
                  <label className="auth-label">Full Name</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                      <circle cx="12" cy="7" r="4"/>
                    </svg>
                    <input type="text" name="name" placeholder="John Doe"
                      value={form.name} onChange={handleChange}
                      className="auth-input" autoComplete="name" />
                  </div>
                  {errors.name && <span className="auth-error-msg">{errors.name}</span>}
                </div>

                <fieldset className="auth-avatar-field">
                  <legend className="auth-label">Choose your avatar</legend>
                  <div className="auth-avatar-grid">
                    {AVATAR_OPTIONS.map(avatar => (
                      <button
                        key={avatar.id}
                        type="button"
                        className={`auth-avatar-choice ${form.avatar === avatar.id ? "auth-avatar-choice--selected" : ""}`}
                        aria-pressed={form.avatar === avatar.id}
                        aria-label={`Choose ${avatar.label} avatar`}
                        onClick={() => setForm(current => ({ ...current, avatar: avatar.id }))}
                      >
                        <ProfileAvatar value={avatar.id} name={avatar.label} animated />
                        <span>{avatar.label}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                {/* Email */}
                <div className={`auth-field ${errors.email ? "auth-field--error" : ""}`}>
                  <label className="auth-label">Email Address</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                      <polyline points="22,6 12,13 2,6"/>
                    </svg>
                    <input type="email" name="email" placeholder="your@email.com"
                      value={form.email} onChange={handleChange}
                      className="auth-input" autoComplete="email" />
                  </div>
                  {errors.email && <span className="auth-error-msg">{errors.email}</span>}
                </div>

                {/* Phone */}
                <div className={`auth-field ${errors.phone ? "auth-field--error" : ""}`}>
                  <label className="auth-label">Phone Number</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.47 2 2 0 0 1 3.59 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <input type="tel" name="phone" placeholder="+91 98765 43210"
                      value={form.phone} onChange={handleChange}
                      className="auth-input" autoComplete="tel" />
                  </div>
                  {errors.phone && <span className="auth-error-msg">{errors.phone}</span>}
                </div>

                {/* Password */}
                <div className={`auth-field ${errors.password ? "auth-field--error" : ""}`}>
                  <label className="auth-label">Password</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <input type={showPwd ? "text" : "password"} name="password"
                      placeholder="Min. 8 characters"
                      value={form.password} onChange={handleChange}
                      className="auth-input auth-input--pwd" autoComplete="new-password" />
                    <button type="button" className="auth-pwd-toggle"
                      onClick={() => setShowPwd(s => !s)}>
                      {showPwd
                        ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      }
                    </button>
                  </div>
                  {/* Strength bar */}
                  {form.password && (
                    <div className="auth-pwd-strength">
                      <div className="auth-pwd-strength__bars">
                        {[1,2,3,4].map(n => (
                          <div key={n} className="auth-pwd-strength__bar"
                            style={{ background: n <= pwdStr ? PWD_COLORS[pwdStr] : "rgba(255,255,255,0.1)" }} />
                        ))}
                      </div>
                      {pwdStr > 0 && (
                        <span style={{ color: PWD_COLORS[pwdStr] }}>
                          {PWD_LABELS[pwdStr]}
                        </span>
                      )}
                    </div>
                  )}
                  {errors.password && <span className="auth-error-msg">{errors.password}</span>}
                </div>

                {/* Confirm Password */}
                <div className={`auth-field ${errors.confirm ? "auth-field--error" : ""}`}>
                  <label className="auth-label">Confirm Password</label>
                  <div className="auth-input-wrap">
                    <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    <input type={showConf ? "text" : "password"} name="confirm"
                      placeholder="Repeat your password"
                      value={form.confirm} onChange={handleChange}
                      className="auth-input auth-input--pwd" autoComplete="new-password" />
                    <button type="button" className="auth-pwd-toggle"
                      onClick={() => setShowConf(s => !s)}>
                      {showConf
                        ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      }
                    </button>
                  </div>
                  {errors.confirm && <span className="auth-error-msg">{errors.confirm}</span>}
                </div>

                {/* Terms */}
                <div className={`auth-field ${errors.terms ? "auth-field--error" : ""}`}>
                  <label className="auth-checkbox-row">
                    <div className={`auth-checkbox ${form.terms ? "checked" : ""}`}>
                      <input type="checkbox" name="terms" checked={form.terms} onChange={handleChange} />
                      <svg viewBox="0 0 12 10" fill="none">
                        <polyline points="1,5 4.5,8.5 11,1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <span className="auth-checkbox-label">
                      I agree to the{" "}
                      <a href="#" className="auth-link">Terms of Service</a> and{" "}
                      <a href="#" className="auth-link">Privacy Policy</a>
                    </span>
                  </label>
                  {errors.terms && <span className="auth-error-msg">{errors.terms}</span>}
                </div>

                <p className="auth-sharing-note">
                  When you create an account, your name, email, and phone number are sent to Formspree for signup notifications. Your password is never shared.
                </p>

                <button type="submit" className="auth-submit-btn" disabled={loading}>
                  {loading ? <span className="auth-spinner" /> : "Create Account →"}
                </button>
              </form>

              <p className="auth-card__footer">
                Already have an account?{" "}
                <Link to="/signin" className="auth-card__footer-link">Sign in →</Link>
              </p>
            </>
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

export default SignUp;
