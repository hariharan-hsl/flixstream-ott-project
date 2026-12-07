import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useAuth } from "../../shared/context/AuthContext";
import FlixLogo from "../../shared/components/FlixLogo";
import "./Auth.css";

const SignIn = () => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { signIn, user } = useAuth();

  const [showPwd, setShowPwd] = useState(false);
  const [apiErr,  setApiErr]  = useState("");

  const from = location.state?.from || "/";

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ mode: "onBlur", reValidateMode: "onChange" });

  const remember = watch("remember");

  useEffect(() => { if (user) navigate(from, { replace: true }); }, [user]);

  const onSubmit = async (data) => {
    setApiErr("");
    const result = await signIn({ email: data.email, password: data.password, remember: !!data.remember });
    if (result.ok) {
      // Admin → redirect to admin dashboard
      const dest = result.user?.role === "admin" ? "/admin" : from;
      navigate(dest, { replace: true });
    } else {
      setApiErr(result.error);
    }
  };

  return (
    <div className="auth-page">
      {/* Background */}
      <div className="auth-page__bg">
        <div className="auth-page__bg-grid" />
        <div className="auth-page__bg-glow auth-page__bg-glow--1" />
        <div className="auth-page__bg-glow auth-page__bg-glow--2" />
      </div>

      <div className="auth-container">
        {/* Logo */}
        <div className="auth-logo-wrap">
          <FlixLogo size="lg" linkTo="/" />
        </div>

        <div className="auth-card">
          {/* Header */}
          <div className="auth-card__header">
            <div className="auth-card__icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                <polyline points="10 17 15 12 10 7"/>
                <line x1="15" y1="12" x2="3" y2="12"/>
              </svg>
            </div>
            <h1 className="auth-card__title">Welcome Back</h1>
            <p className="auth-card__subtitle">Sign in to continue watching</p>
          </div>

          {/* API error */}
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

          <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Email */}
            <div className={`auth-field ${errors.email ? "auth-field--error" : ""}`}>
              <label className="auth-label">Email Address</label>
              <div className="auth-input-wrap">
                <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                <input
                  type="email" placeholder="your@email.com"
                  className="auth-input" autoComplete="email"
                  {...register("email", {
                    required: "Email is required.",
                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." },
                    onChange: () => setApiErr(""),
                  })}
                />
              </div>
              {errors.email && <span className="auth-error-msg">{errors.email.message}</span>}
            </div>

            {/* Password */}
            <div className={`auth-field ${errors.password ? "auth-field--error" : ""}`}>
              <div className="auth-label-row">
                <label className="auth-label">Password</label>
                <Link to="/forgot-password" className="auth-forgot">Forgot password?</Link>
              </div>
              <div className="auth-input-wrap">
                <svg className="auth-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <input
                  type={showPwd ? "text" : "password"}
                  placeholder="Enter your password"
                  className="auth-input auth-input--pwd" autoComplete="current-password"
                  {...register("password", {
                    required: "Password is required.",
                    onChange: () => setApiErr(""),
                  })}
                />
                <button type="button" className="auth-pwd-toggle"
                  onClick={() => setShowPwd(s => !s)} aria-label="Toggle password">
                  {showPwd ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  )}
                </button>
              </div>
              {errors.password && <span className="auth-error-msg">{errors.password.message}</span>}
            </div>

            {/* Remember me */}
            <label className="auth-checkbox-row">
              <div className={`auth-checkbox ${remember ? "checked" : ""}`}>
                <input type="checkbox" {...register("remember")} />
                <svg viewBox="0 0 12 10" fill="none">
                  <polyline points="1,5 4.5,8.5 11,1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <span className="auth-checkbox-label">Keep me signed in</span>
            </label>

            {/* Submit */}
            <button type="submit" className="auth-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? (
                <span className="auth-spinner" />
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                    <polyline points="10 17 15 12 10 7"/>
                    <line x1="15" y1="12" x2="3" y2="12"/>
                  </svg>
                  Sign In
                </>
              )}
            </button>
          </form>

          {/* Footer link */}
          <p className="auth-card__footer">
            Don't have an account?{" "}
            <Link to="/signup" className="auth-card__footer-link">Create account →</Link>
          </p>
        </div>

        {/* Back to home */}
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

export default SignIn;
