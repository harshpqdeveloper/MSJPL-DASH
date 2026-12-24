// "Forgot ID or Password?" popup on the sign-in page. Information only: it names the admins who
// can help. It does not reset anything and shows no passwords or contact details.
//
// The "Contact Admin" button: if VITE_ADMIN_CONTACT_URL is set at build time (a tel:, mailto: or
// https:// link) it opens that link; otherwise it just closes the popup.
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconInfo, IconPhone, IconUsers, IconX } from "../icons.jsx";

export const LOGIN_HELP_ADMINS = ["Sachin Salve", "Harsh Vishwakarma"];

const CONTACT_URL = (() => {
  const v = String(import.meta.env.VITE_ADMIN_CONTACT_URL || "").trim();
  return /^(tel:|mailto:|https:\/\/)/i.test(v) ? v : "";
})();

const EXIT_MS = 180;
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])';

export default function ForgotCredentialsModal({ open, onClose }) {
  const [shown, setShown] = useState(open);   // stays true until the closing animation ends
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // open at once; on close play the exit animation, then unmount
  useEffect(() => {
    if (open) { setShown(true); setClosing(false); return undefined; }
    if (!shown) return undefined;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setShown(false); return undefined; }
    setClosing(true);
    const t = setTimeout(() => { setShown(false); setClosing(false); }, EXIT_MS);
    return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // while open: focus the close button, Esc closes, Tab stays inside, page doesn't scroll
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onCloseRef.current(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (before && typeof before.focus === "function") before.focus(); // back to "Forgot ID or Password?"
    };
  }, [open]);

  if (!open && !shown) return null; // rendered at once on open, so the close button can take focus

  return createPortal(
    <div className={`lp-modal-backdrop${closing ? " is-closing" : ""}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className={`lp-modal${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true"
        aria-labelledby="lp-forgot-title" aria-describedby="lp-forgot-text">
        <button ref={closeBtnRef} type="button" className="lp-modal-close" onClick={onClose} aria-label="Close">
          <IconX width={20} height={20} />
        </button>
        <div className="lp-modal-icon" aria-hidden="true"><IconInfo width={24} height={24} strokeWidth={2.2} /></div>
        <h2 id="lp-forgot-title" className="lp-modal-title">Forgot ID or Password?</h2>
        <p id="lp-forgot-text" className="lp-modal-text">
          If you have forgotten your ID or password, please contact the following administrators for assistance:
        </p>
        <ul className="lp-admins" aria-label="Administrators">
          {LOGIN_HELP_ADMINS.map((name, i) => (
            <li key={name} className="lp-admin" style={{ "--i": i }}>
              <span className="lp-admin-icon" aria-hidden="true"><IconUsers width={20} height={20} /></span>
              <span className="lp-admin-name">{name}</span>
            </li>
          ))}
        </ul>
        <p className="lp-modal-text lp-modal-foot">They will help you recover your login credentials.</p>
        {CONTACT_URL ? (
          <a className="lp-btn lp-btn-primary" href={CONTACT_URL} target={CONTACT_URL.startsWith("https") ? "_blank" : undefined}
            rel="noopener noreferrer">
            <IconPhone width={18} height={18} /> Contact Admin
          </a>
        ) : (
          <button type="button" className="lp-btn lp-btn-primary" onClick={onClose}>
            <IconPhone width={18} height={18} /> Contact Admin
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
