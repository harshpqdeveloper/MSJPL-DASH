// Sign-in screen shown before the dashboard (and before /admin): animated background, welcome
// section | M. SURESH logo + sign-in card | animated building scene, with a "Forgot ID or Password?"
// popup that names the admins.
// The sign-in itself is unchanged: POST /api/auth/login with { username, password }, and the
// server's answer goes to onSuccess exactly as before. Styles and animations: loginCss.js.
import React, { useCallback, useRef, useState } from "react";
import { GLOBAL_CSS } from "../theme.js";
import {
  IconAlertTriangle, IconArrowRight, IconBarChart, IconEye, IconEyeOff, IconHelpCircle, IconInfo,
  IconLock, IconShieldCheck, IconUser, IconZap,
} from "../icons.jsx";
import BrandLogo from "./BrandLogo.jsx";
import LoginBackground from "./LoginBackground.jsx";
import LoginIllustration from "./LoginIllustration.jsx";
import ForgotCredentialsModal from "./ForgotCredentialsModal.jsx";
import { LOGIN_CSS } from "./loginCss.js";

const FEATURES = [
  { label: "Real-Time Reports", desc: "Production, casting and stock figures, kept up to date", Icon: IconBarChart },
  { label: "Secure & Reliable", desc: "Your own private ID for every sign-in", Icon: IconShieldCheck },
  { label: "Easy Access", desc: "Open it on an office PC, laptop or phone", Icon: IconZap },
];

function LockBadge() {
  return (
    <div className="lp-lock" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <defs>
          <linearGradient id="lp-lock-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <path className="lp-shackle" d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="#7C3AED" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="4" y="10" width="16" height="12" rx="3.2" fill="url(#lp-lock-g)" />
        <circle cx="12" cy="15.3" r="1.7" fill="#fff" />
        <rect x="11.15" y="15.8" width="1.7" height="3.2" rx=".85" fill="#fff" />
      </svg>
    </div>
  );
}

export default function LoginPage({ onSuccess, title = "Sign In", note, error: outsideError = "" }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const idRef = useRef(null);
  const passwordRef = useRef(null);
  const [shaking, setShaking] = useState(false); // short shake of the card when something is wrong
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const shake = () => setShaking(true);

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const missing = {};
    if (!username.trim()) missing.username = "Please enter your ID.";
    if (!password) missing.password = "Please enter your password.";
    setFieldErrors(missing);
    if (missing.username || missing.password) {
      (missing.username ? idRef : passwordRef).current?.focus();
      shake();
      return;
    }
    setLoading(true);
    setError("");
    let failed = false;
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) { onSuccess({ username: body.username, isAdmin: body.isAdmin, inventoryAccess: Boolean(body.inventoryAccess), accStoreAccess: Boolean(body.accStoreAccess), parentWiseAccess: Boolean(body.parentWiseAccess) }); return; }
      setError(body.error || "Could not sign in.");
      failed = true;
    } catch {
      setError("Could not reach the server.");
      failed = true;
    } finally {
      setLoading(false);
    }
    if (failed) { shake(); passwordRef.current?.focus(); passwordRef.current?.select(); } // ready to type the password again
  };

  const onUsername = (e) => {
    setUsername(e.target.value);
    if (fieldErrors.username) setFieldErrors((f) => ({ ...f, username: undefined }));
    if (error) setError("");
  };
  const onPassword = (e) => {
    setPassword(e.target.value);
    if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
    if (error) setError("");
  };

  const alert = error
    ? { kind: "is-error", text: error, Icon: IconAlertTriangle }
    : outsideError ? { kind: "is-notice", text: outsideError, Icon: IconInfo } : null;

  return (
    <div className={`lp${helpOpen ? " is-paused" : ""}`}>
      <style>{GLOBAL_CSS}{LOGIN_CSS}</style>
      <LoginBackground />

      <main className="lp-main">
        <section className="lp-welcome" aria-label="Welcome">
          <p className="lp-hello">
            <span className="lp-hello-line">Welcome</span>{" "}
            <span className="lp-hello-line lp-grad">Back!</span>
            <span className="lp-accent" aria-hidden="true" />
          </p>
          <p className="lp-sub">Sign in to access your dashboard and stay updated.</p>
          <ul className="lp-features">
            {FEATURES.map(({ label, desc, Icon }, i) => (
              <li key={label} className="lp-feature" style={{ "--i": i }}>
                <span className="lp-feature-icon" aria-hidden="true"><Icon width={24} height={24} strokeWidth={2} /></span>
                <span>
                  <span className="lp-feature-title">{label}</span>
                  <span className="lp-feature-desc">{desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="lp-center">
          <BrandLogo className="lp-logo" animated />
          <div className="lp-card-wrap">
            <div className="lp-card-glow" aria-hidden="true" />
            <div className={`lp-card${loading ? " is-loading" : ""}${shaking ? " is-shaking" : ""}`}
              onAnimationEnd={(e) => { if (e.animationName === "lpShake") setShaking(false); }}>
              <LockBadge />
              <h1 className="lp-title">{title}</h1>
              <p className="lp-desc">{note || "Production & Casting Dashboard. Sign in with the ID and password you were given."}</p>

              <form onSubmit={submit} noValidate aria-busy={loading}>
                <div className="lp-field">
                  <div className={`lp-input-box${fieldErrors.username ? " is-invalid" : ""}`}>
                    <IconUser className="lp-input-icon" width={20} height={20} aria-hidden="true" />
                    <input
                      id="lp-id" ref={idRef} type="text" className="lp-input" placeholder=" "
                      autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false}
                      value={username} onChange={onUsername} readOnly={loading}
                      aria-invalid={fieldErrors.username ? "true" : undefined}
                      aria-describedby={fieldErrors.username ? "lp-id-error" : undefined}
                    />
                    <label htmlFor="lp-id" className="lp-float-label">ID</label>
                  </div>
                  {fieldErrors.username && (
                    <div id="lp-id-error" className="lp-field-error"><IconAlertTriangle width={14} height={14} aria-hidden="true" />{fieldErrors.username}</div>
                  )}
                </div>

                <div className="lp-field">
                  <div className={`lp-input-box${fieldErrors.password ? " is-invalid" : ""}`}>
                    <IconLock className="lp-input-icon" width={20} height={20} aria-hidden="true" />
                    <input
                      id="lp-password" ref={passwordRef} type={showPassword ? "text" : "password"} className="lp-input"
                      placeholder=" " autoComplete="current-password" autoCapitalize="none" spellCheck={false}
                      value={password} onChange={onPassword} readOnly={loading}
                      aria-invalid={fieldErrors.password ? "true" : undefined}
                      aria-describedby={fieldErrors.password ? "lp-password-error" : undefined}
                    />
                    <label htmlFor="lp-password" className="lp-float-label">Password</label>
                    <button
                      type="button" className={`lp-eye${showPassword ? " is-on" : ""}`} onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}
                      aria-controls="lp-password" title={showPassword ? "Hide password" : "Show password"}
                    >
                      <IconEye className="i-show" width={20} height={20} aria-hidden="true" />
                      <IconEyeOff className="i-hide" width={20} height={20} aria-hidden="true" />
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <div id="lp-password-error" className="lp-field-error"><IconAlertTriangle width={14} height={14} aria-hidden="true" />{fieldErrors.password}</div>
                  )}
                </div>

                {alert && (
                  <div className={`lp-alert ${alert.kind}`} role={alert.kind === "is-error" ? "alert" : "status"}>
                    <alert.Icon width={17} height={17} aria-hidden="true" />
                    <span>{alert.text}</span>
                  </div>
                )}

                <button type="submit" className="lp-btn lp-btn-primary" disabled={loading} aria-busy={loading}>
                  <span className="lp-btn-shine" aria-hidden="true" />
                  {loading
                    ? <><span className="lp-spinner" aria-hidden="true" /> Signing in…</>
                    : <>Sign In <IconArrowRight className="lp-btn-arrow" width={20} height={20} strokeWidth={2.4} aria-hidden="true" /></>}
                </button>
              </form>

              <div className="lp-secure"><IconShieldCheck width={18} height={18} aria-hidden="true" /> Secure Login</div>
              <button type="button" className="lp-forgot" onClick={() => setHelpOpen(true)} aria-haspopup="dialog">
                <IconHelpCircle width={20} height={20} aria-hidden="true" /> Forgot ID or Password?
              </button>
            </div>
          </div>
        </div>

        <LoginIllustration />
      </main>

      <ForgotCredentialsModal open={helpOpen} onClose={closeHelp} />
    </div>
  );
}
