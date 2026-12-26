// /admin — the admin adds dashboard users (ID + password), resets passwords and removes users,
// decides per user who may open Diamond & LGD Inventory, ACC STORE REPORT and Parent Wise (each with their own
// password for that section), and can give other users admin rights. Passwords are shown exactly once,
// right after they are created or reset; the server
// only keeps a hash.
import React, { useCallback, useEffect, useState } from "react";
import logoSmall from "../assets/logo-small.png";
import { C, GLOBAL_CSS } from "../theme.js";
import { Panel } from "../ui.jsx";
import { IconLogOut, IconUsers, IconRefresh, IconX, IconCheckCircle } from "../icons.jsx";
import { useSession } from "./session.js";

const PW_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function generatePassword(length = 10) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => PW_ALPHABET[n % PW_ALPHABET.length]).join("");
}

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"numeric", minute:"2-digit" }) : "—");

// Protected sections the admin gives per-user access to (server side: SECTIONS in lib/userAuth.js).
// Each user given access has their own password for that section.
const SECTION_UI = {
  inventory: { name: "Diamond & LGD Inventory", short: "Inventory", page: "the Diamond & LGD Inventory page" },
  accStore: { name: "Store Operation", short: "Store Operation", page: "the Store Operation pages" },
  parentWise: { name: "Parent Wise", short: "Parent Wise", page: "the Parent Wise page" },
};

export default function AdminUsers() {
  const { session, logout, expired } = useSession();
  const [users, setUsers] = useState(null);
  const [mainAdmin, setMainAdmin] = useState(null); // the server's admin login (can't be changed here)
  const [loadError, setLoadError] = useState("");
  const [newId, setNewId] = useState("");
  const [newPw, setNewPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState(null); // { username, password, kind: "added" | "reset" }
  const [copied, setCopied] = useState(false);

  // One place for every /api/auth/users and /api/auth/access call: handles a lost session and server errors.
  const call = useCallback(async (method, body, path = "/api/auth/users") => {
    const res = await fetch(path, {
      method, cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 403) { expired(); throw new Error("Signed out"); }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Something went wrong.");
    return json;
  }, [expired]);

  const refresh = useCallback(async () => {
    try {
      const { users: list, mainAdmin: owner } = await call("GET");
      setUsers(list.sort((a, b) => a.username.localeCompare(b.username)));
      setMainAdmin(owner || null);
      setLoadError("");
    } catch (e) {
      setLoadError(e.message);
    }
  }, [call]);

  useEffect(() => { refresh(); }, [refresh]);

  const showCredentials = (result, kind) => { setCreated({ ...result, kind }); setCopied(false); };

  const addUser = async (e) => {
    e.preventDefault();
    if (!newId.trim() || busy) return;
    setBusy(true); setFormError("");
    try {
      showCredentials(await call("POST", { username: newId, password: newPw || undefined }), "added");
      setNewId(""); setNewPw("");
      await refresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resetUser = async (username) => {
    if (!window.confirm(`Give "${username}" a new password? Their current password will stop working.`)) return;
    setBusy(true);
    try {
      showCredentials(await call("PATCH", { username }), "reset");
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Protected-section access (Diamond & LGD Inventory, ACC STORE REPORT): give (or reset) = a new
  // section password for that user.
  const setSectionAccess = async (section, username, reset) => {
    const ui = SECTION_UI[section];
    const typed = window.prompt(
      `${reset ? "Reset" : "Give"} ${ui.name} access for "${username}".\n\n` +
      `Type their ${ui.short} password, or leave it blank to generate one:`, "");
    if (typed === null) return; // cancelled
    setBusy(true);
    try {
      showCredentials({ ...(await call("POST", { username, section, password: typed.trim() || undefined }, "/api/auth/access")), section }, reset ? "section-reset" : "section-added");
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeSectionAccess = async (section, username) => {
    const ui = SECTION_UI[section];
    if (!window.confirm(`Remove ${ui.name} access for "${username}"? They will no longer see ${ui.page}.`)) return;
    setBusy(true);
    try {
      await call("DELETE", { username, section }, "/api/auth/access");
      if (created?.username === username && created.section === section) setCreated(null);
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Admin rights for a dashboard user (nobody can change their own — the server refuses that too).
  const setAdmin = async (username, makeAdmin) => {
    const question = makeAdmin
      ? `Make "${username}" an admin?\n\nThey will be able to add and remove users, reset passwords, give or remove Diamond & LGD Inventory, Store Operation and Parent Wise access, and make other users admins. They also open all three sections without their passwords.`
      : `Remove admin rights from "${username}"? They stay a normal dashboard user.`;
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      await call("POST", { username, admin: makeAdmin }, "/api/auth/role");
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async (username) => {
    if (!window.confirm(`Remove "${username}"? They will no longer be able to open the dashboard.`)) return;
    setBusy(true);
    try {
      await call("DELETE", { username });
      if (created?.username === username) setCreated(null);
      await refresh();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sectionUi = created && created.section ? SECTION_UI[created.section] : null; // a section password was just set
  const isInv = Boolean(sectionUi);
  const shareText = created && (sectionUi
    ? `${sectionUi.name}\nLink: ${window.location.origin}\nID: ${created.username}\n${sectionUi.short} password: ${created.password}\n(Sign in with your normal ID and password first, then enter this on ${sectionUi.page}.)`
    : `Production & Casting Dashboard\nLink: ${window.location.origin}\nID: ${created.username}\nPassword: ${created.password}`);
  const createdTitle = created && (sectionUi
    ? (created.kind === "section-added" ? `${sectionUi.name} access given` : `${sectionUi.short} password reset`)
    : ({ added: "User added", reset: "Password reset" })[created.kind]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareText); setCopied(true); } catch { setCopied(false); }
  };

  const th = { textAlign:"left", padding:"11px 14px", fontWeight:700, color:"#fff", whiteSpace:"nowrap" };
  const td = { padding:"10px 14px", borderBottom:`1px solid ${C.line}`, whiteSpace:"nowrap" };

  return (
    <div style={{ background:C.bg, minHeight:"100vh", fontFamily:"'Inter',system-ui,sans-serif", color:C.text }}>
      <style>{GLOBAL_CSS}</style>

      <header className="dash-header" style={{ padding:"14px clamp(14px,4vw,26px)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:14 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, minWidth:0 }}>
            <img src={logoSmall} alt="m.suresh" style={{ height:30, width:"auto", flex:"none" }} />
            <div style={{ minWidth:0 }}>
              <h1 style={{ margin:0, fontFamily:"'Fraunces',serif", fontWeight:700, fontSize:"clamp(16px,4.5vw,21px)", color:C.text }}>Users &amp; access</h1>
              <div style={{ fontSize:12, color:C.mut, marginTop:2, wordBreak:"break-word" }}>Signed in as admin · {session.username}</div>
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:9 }}>
            <a href="/" className="btn btn-ghost" style={{ textDecoration:"none" }}>← Dashboard</a>
            <button type="button" className="btn btn-icon" onClick={logout} aria-label="Log out" title="Log out">
              <IconLogOut width={16} height={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Full screen width, same side padding as the dashboard. */}
      <main style={{ padding:"20px clamp(14px,4vw,26px) 40px" }}>
        <Panel title="Add a user" hint="they sign in to the dashboard with this ID and password" style={{ marginBottom:20 }}>
          <form onSubmit={addUser} style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"flex-start", maxWidth:980 }}>
            <input className="input" placeholder="ID (e.g. ramesh)" value={newId} autoCapitalize="none" spellCheck={false}
              onChange={(e) => setNewId(e.target.value)} style={{ paddingLeft:14, flex:"1 1 200px", minWidth:0 }} />
            <div style={{ display:"flex", gap:8, flex:"1 1 260px", minWidth:0 }}>
              <input className="input" placeholder="Password (blank = auto-generate)" value={newPw}
                onChange={(e) => setNewPw(e.target.value)} style={{ paddingLeft:14, flex:1, minWidth:0, fontFamily: newPw ? "ui-monospace,monospace" : undefined }} />
              <button type="button" className="btn btn-ghost" onClick={() => setNewPw(generatePassword())} title="Fill in a random password">
                <IconRefresh width={14} height={14} /> Generate
              </button>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy || !newId.trim()} style={{ flex:"none" }}>
              {busy ? "Saving…" : "Add user"}
            </button>
          </form>
          <div style={{ fontSize:11.5, color:C.faint, marginTop:9 }}>ID: 3–40 characters — letters, numbers, . _ - @ (not case-sensitive). Password: at least 6 characters.</div>
          {formError && <div style={{ fontSize:12.5, color:"var(--danger-dk)", marginTop:10 }}>{formError}</div>}

          {created && (
            <div className="card" style={{ marginTop:16, padding:16, border:"1px solid var(--success-dk)", background:"rgba(34,197,94,.07)" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12 }}>
                <div style={{ fontSize:13, fontWeight:800, color:"var(--success-dk)", display:"flex", alignItems:"center", gap:7 }}>
                  <IconCheckCircle width={16} height={16} />
                  {createdTitle} — copy these now, the password won't be shown again
                </div>
                <button type="button" className="btn btn-icon" onClick={() => setCreated(null)} aria-label="Dismiss" title="Dismiss" style={{ flex:"none" }}>
                  <IconX width={14} height={14} />
                </button>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"auto 1fr", gap:"6px 14px", fontSize:14, margin:"12px 0 14px" }}>
                <span style={{ color:C.mut }}>ID</span><b style={{ fontFamily:"ui-monospace,monospace", wordBreak:"break-all" }}>{created.username}</b>
                <span style={{ color:C.mut }}>{isInv ? `${sectionUi.short} password` : "Password"}</span><b style={{ fontFamily:"ui-monospace,monospace", wordBreak:"break-all" }}>{created.password}</b>
              </div>
              {isInv && <div style={{ fontSize:12, color:C.mut, marginBottom:12 }}>They sign in with their normal ID and password, then enter this {sectionUi.short} password on {sectionUi.page}.</div>}
              <button type="button" className="btn btn-primary" onClick={copy}>{copied ? "Copied ✓" : isInv ? `Copy ID & ${sectionUi.short} password` : "Copy ID & password"}</button>
            </div>
          )}
        </Panel>

        <Panel title="Users" hint="everyone who can open the dashboard"
          right={users && <span style={{ fontSize:11.5, color:C.mut, background:"var(--panel-2)", border:`1px solid ${C.line}`, borderRadius:999, padding:"5px 12px" }}><b style={{ color:C.text }}>{users.length}</b> {users.length === 1 ? "user" : "users"}</span>}>
          <div style={{ fontSize:12, color:C.mut, marginBottom:12 }}>
            Main admin login (<b>{mainAdmin || "set on the server"}</b>) is set on the server and can't be changed here.
            Users with <b>admin rights</b> can manage users and access too.
            <br />
            <b>Diamond &amp; LGD Inventory</b>, <b>Store Operation</b> and <b>Parent Wise</b> are visible only to users given access below — each
            with their own password for that section, asked after their normal sign-in. Admins always have access.
          </div>
          {loadError && <div style={{ fontSize:12.5, color:"var(--danger-dk)", marginBottom:12 }}>{loadError}</div>}
          {users === null && !loadError && <div className="shimmer-bar" style={{ width:160 }} />}
          {users && users.length === 0 && (
            <div className="empty-state">
              <IconUsers width={30} height={30} />
              <div style={{ fontSize:13 }}>No users yet. Add one above.</div>
            </div>
          )}
          {users && users.length > 0 && (
            <div className="table-wrap">
              <div className="table-scroll">
                <table style={{ fontSize:12.5 }}>
                  <thead><tr style={{ fontSize:10.5, textTransform:"uppercase", letterSpacing:".05em" }}>
                    <th style={th}>ID</th><th style={th}>Added · password set</th><th style={th}>Diamond &amp; LGD Inventory access</th><th style={th}>Store Operation access</th><th style={th}>Parent Wise access</th><th style={th}>Admin rights</th><th style={{ ...th, textAlign:"right" }}>Login</th>
                  </tr></thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.username} className="hoverable">
                        <td style={{ ...td, fontWeight:700, color:"var(--primary-dk)" }}>
                          {u.username}{u.username === session.username && <span style={{ fontWeight:600, color:C.mut }}> (you)</span>}
                        </td>
                        <td style={td}>
                          <div>{fmtDate(u.createdAt)}</div>
                          <div style={{ fontSize:11.5, color:C.mut, marginTop:2 }}>password {fmtDate(u.passwordSetAt)}</div>
                        </td>
                        {Object.keys(SECTION_UI).map((section) => {
                          const ui = SECTION_UI[section];
                          const has = Boolean(u[`${section}Access`]);
                          return (
                            <td key={section} style={td}>
                              {/* one protected section: status + its own buttons */}
                              <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                                {u.isAdmin && (
                                  <span className="pill-soft" style={{ background:"rgba(124,58,237,.12)", color:"var(--primary-dk)" }} title="Admins open this section without a section password">
                                    <span className="dot" style={{ background:"var(--primary-1)" }} />Admin · always
                                  </span>
                                )}
                                {has ? (<>
                                  {!u.isAdmin && (
                                    <span className="pill-soft" style={{ background:"rgba(34,197,94,.12)", color:"var(--success-dk)" }} title={`${ui.short} password set ${fmtDate(u[`${section}SetAt`])}`}>
                                      <span className="dot" style={{ background:"var(--success)" }} />Access
                                    </span>
                                  )}
                                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setSectionAccess(section, u.username, true)}
                                    title={`Give this user a new ${ui.short} password`}>New password</button>
                                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => removeSectionAccess(section, u.username)}
                                    title={`Hide ${ui.name} from this user`}>Remove access</button>
                                </>) : (<>
                                  {!u.isAdmin && <span className="pill-soft" style={{ background:"var(--panel-2)", color:C.mut, border:`1px solid ${C.line}` }}>No access</span>}
                                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setSectionAccess(section, u.username, false)}
                                    title={`Let this user open ${ui.name} with their own password`}>Give access</button>
                                </>)}
                              </div>
                            </td>
                          );
                        })}
                        <td style={td}>
                          <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                            {u.isAdmin ? (<>
                              <span className="pill-soft" style={{ background:"rgba(124,58,237,.12)", color:"var(--primary-dk)" }} title={u.adminSince ? `Admin since ${fmtDate(u.adminSince)}` : undefined}>
                                <span className="dot" style={{ background:"var(--primary-1)" }} />Admin
                              </span>
                              {u.username !== session.username && (
                                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAdmin(u.username, false)}>Remove admin</button>
                              )}
                            </>) : (
                              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAdmin(u.username, true)}
                                title="Let this user manage users and access like the admin">Make admin</button>
                            )}
                          </div>
                        </td>
                        <td style={{ ...td, textAlign:"right" }}>
                          <div style={{ display:"inline-flex", gap:8 }}>
                            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => resetUser(u.username)}>Reset password</button>
                            <button type="button" className="btn btn-ghost" disabled={busy || u.username === session.username} onClick={() => removeUser(u.username)} style={{ color:"var(--danger-dk)" }}
                              title={u.username === session.username ? "You can't remove your own account" : undefined}>Remove</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Panel>
      </main>
    </div>
  );
}
