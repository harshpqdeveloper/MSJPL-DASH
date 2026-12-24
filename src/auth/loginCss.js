// Styles for the sign-in page (LoginPage.jsx, LoginBackground.jsx, LoginIllustration.jsx, BrandLogo
// animated) and its "Forgot ID or Password?" popup. Everything is prefixed lp-/lpl- so nothing leaks
// into the dashboard. Only transform and opacity are animated continuously (cheap for the graphics
// card); all motion stops with the "reduce motion" setting, and the background pauses while the
// popup is open (.lp.is-paused).
//
// Desktop: welcome 30% | logo + card 38% | animated building 32%, filling the screen.
// Tablet (861-1180px): welcome + small building on the left, card on the right.
// Phone (<=860px): logo, greeting, card, features stacked; no building.
export const LOGIN_CSS = `
.lp{position:relative;min-height:100vh;min-height:100dvh;width:100%;display:flex;flex-direction:column;
  font-family:'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;color:#0B1640;
  background:linear-gradient(160deg,#F1EEFF 0%,#ECF1FF 42%,#F6F8FF 70%,#E9EFFF 100%);
  --in-h:clamp(52px,6.8vh,62px);--btn-h:clamp(52px,7vh,62px)}
.lp-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}

/* ================= animated background ================= */
/* the shapes are clipped by this layer, not by .lp, so focusing a field can never scroll the page box */
.lp-bg{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;animation:lpFadeIn 1.2s ease backwards}
.lp-aurora{position:absolute;inset:-25%;will-change:transform;animation:lpAurora 34s ease-in-out infinite alternate;
  background:
    radial-gradient(38% 34% at 22% 26%,rgba(124,58,237,.26),transparent 70%),
    radial-gradient(34% 30% at 78% 22%,rgba(59,130,246,.22),transparent 70%),
    radial-gradient(42% 38% at 68% 82%,rgba(99,102,241,.22),transparent 70%),
    radial-gradient(30% 30% at 14% 84%,rgba(56,189,248,.16),transparent 70%)}
.lp-beam{position:absolute;top:-30%;left:36%;width:20%;height:160%;opacity:0;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent);animation:lpBeam 16s ease-in-out infinite}
.lp-blob{position:absolute;border-radius:42% 58% 63% 37% / 46% 41% 59% 54%;will-change:transform}
.lp-blob-tl{width:620px;height:480px;left:-290px;top:-290px;opacity:.7;
  background:linear-gradient(135deg,#7C3AED 0%,#6366F1 50%,#8FB8FF 100%);animation:lpBlobA 24s ease-in-out infinite}
.lp-blob-br{width:760px;height:430px;right:-320px;bottom:-270px;opacity:.62;
  background:linear-gradient(135deg,#93C5FD 0%,#6366F1 55%,#7C3AED 100%);animation:lpBlobB 28s ease-in-out infinite}
.lp-dots{position:absolute;width:180px;height:130px;opacity:.5;animation:lpDrift 26s ease-in-out infinite;
  background-image:radial-gradient(rgba(99,102,241,.55) 1.6px,transparent 1.8px);background-size:18px 18px}
.lp-dots-tr{top:22px;right:28px}
.lp-dots-bl{bottom:24px;left:24px;animation-delay:-9s}
.lp-shape{position:absolute;will-change:transform;animation:lpDrift var(--dur,20s) ease-in-out infinite}
.lp-ring{width:150px;height:150px;border-radius:50%;border:2px solid rgba(124,58,237,.16);top:9%;left:27%;--dur:21s}
.lp-ring.sm{width:72px;height:72px;border-color:rgba(59,130,246,.22);top:auto;left:auto;bottom:24%;right:35%;--dur:16s;animation-delay:-5s}
.lp-glass-sq{width:96px;height:96px;border-radius:26px;bottom:15%;left:5%;--dur:25s;animation-delay:-7s;
  background:linear-gradient(135deg,rgba(255,255,255,.7),rgba(255,255,255,.15));border:1px solid rgba(255,255,255,.85);
  box-shadow:0 20px 40px -20px rgba(79,70,229,.35)}
.lp-orb{width:68px;height:68px;border-radius:50%;top:13%;right:31%;--dur:18s;animation-delay:-3s;
  background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.95),rgba(167,139,250,.55) 45%,rgba(99,102,241,.2) 75%)}
.lp-tri-outline{width:44px;top:63%;left:31%;--dur:23s;fill:none;stroke:rgba(0,102,165,.26);stroke-width:3;stroke-linejoin:round}
.lp-particle{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;opacity:0;
  background:radial-gradient(circle,#fff 0%,rgba(196,181,253,.9) 45%,rgba(139,92,246,0) 72%);
  box-shadow:0 0 10px 2px rgba(139,92,246,.28);will-change:transform,opacity;animation:lpRise var(--d) linear var(--delay) infinite}
.lp-waves{position:absolute;left:0;right:0;bottom:0;height:26vh;min-height:140px}
.lp-wave{position:absolute;left:0;bottom:0;width:200%;height:100%;will-change:transform;animation:lpWaveX var(--wd) linear infinite}
.lp-wave svg{width:100%;height:100%;display:block}
.lp-wave.w1{--wd:40s}
.lp-wave.w2{--wd:30s;height:82%;animation-direction:reverse}
.lp-wave.w3{--wd:24s;height:62%}

/* ================= layout ================= */
.lp-main{position:relative;z-index:1;flex:1;width:100%;max-width:1840px;margin:0 auto;box-sizing:border-box;
  display:grid;grid-template-columns:minmax(0,30fr) minmax(0,38fr) minmax(0,32fr);align-items:center;
  column-gap:clamp(20px,2.6vw,56px);padding:clamp(16px,3vh,40px) clamp(20px,3.4vw,72px)}

/* ---- welcome ---- */
.lp-welcome{min-width:0;padding-left:clamp(0px,1.6vw,36px)}
.lp-hello{margin:0;text-transform:uppercase;font-weight:800;font-size:clamp(42px,min(5vw,9.4vh),94px);line-height:.98;letter-spacing:-.035em;color:#0B1640}
.lp-hello-line{display:block;animation:lpInLeft .85s cubic-bezier(.16,1,.3,1) .2s backwards}
.lp-grad{background:linear-gradient(90deg,#7C3AED,#6366F1 35%,#3B82F6 65%,#7C3AED);background-size:250% 100%;
  -webkit-background-clip:text;background-clip:text;color:transparent;
  animation:lpInLeft .85s cubic-bezier(.16,1,.3,1) .32s backwards,lpGradText 9s linear 1.4s infinite}
.lp-accent{display:block;width:clamp(56px,5vw,84px);height:6px;border-radius:99px;margin-top:clamp(14px,2.4vh,22px);
  background:linear-gradient(90deg,#7C3AED,#3B82F6);transform-origin:left;animation:lpGrowX .9s cubic-bezier(.16,1,.3,1) .5s backwards}
.lp-sub{margin:clamp(14px,2.4vh,22px) 0 clamp(20px,3.6vh,36px);font-size:clamp(16px,min(1.4vw,2.6vh),22px);line-height:1.5;
  font-weight:500;color:#1E2A4A;max-width:28ch;animation:lpInLeft .85s cubic-bezier(.16,1,.3,1) .45s backwards}
.lp-features{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:clamp(10px,1.6vh,16px);max-width:470px}
.lp-feature{position:relative;display:flex;align-items:center;gap:16px;padding:clamp(9px,1.4vh,14px) 18px clamp(9px,1.4vh,14px) 12px;
  border-radius:20px;background:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.8);
  box-shadow:0 12px 30px -22px rgba(55,48,163,.5);cursor:default;
  transition:transform .35s cubic-bezier(.16,1,.3,1),box-shadow .35s ease,background-color .35s ease,border-color .35s ease;
  animation:lpInLeft .75s cubic-bezier(.16,1,.3,1) calc(.6s + var(--i) * .13s) backwards}
.lp-feature:hover{transform:translateX(8px);background:rgba(255,255,255,.9);border-color:rgba(167,139,250,.65);
  box-shadow:0 18px 38px -18px rgba(99,102,241,.55)}
.lp-feature-icon{position:relative;width:clamp(44px,6.2vh,56px);height:clamp(44px,6.2vh,56px);border-radius:16px;flex:none;
  display:flex;align-items:center;justify-content:center;color:#4F46E5;overflow:hidden;
  background:linear-gradient(135deg,rgba(124,58,237,.14),rgba(59,130,246,.18));
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.9),0 8px 18px -10px rgba(79,70,229,.5);
  animation:lpBob 4.6s ease-in-out calc(var(--i) * -1.4s) infinite}
.lp-feature-icon::before{content:"";position:absolute;inset:0;background:linear-gradient(135deg,#7C3AED,#4F46E5 55%,#3B82F6);
  opacity:0;transition:opacity .35s ease}
.lp-feature-icon svg{position:relative;transition:color .35s ease,transform .35s cubic-bezier(.34,1.56,.64,1)}
.lp-feature:hover .lp-feature-icon::before{opacity:1}
.lp-feature:hover .lp-feature-icon svg{color:#fff;transform:scale(1.1) rotate(-6deg)}
.lp-feature-title{display:block;font-size:clamp(15px,min(1.2vw,2.2vh),18px);font-weight:700;color:#0B1640}
.lp-feature-desc{display:block;margin-top:2px;font-size:13px;line-height:1.4;color:#3E4868}

/* ---- logo ---- */
.lp-center{display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2.2vh,24px);min-width:0}
.lp-logo{display:block;width:clamp(220px,min(22vw,32vh),340px);height:auto;overflow:visible;
  animation:lpInScale .9s cubic-bezier(.16,1,.3,1) .05s backwards}
.lpl-tri{transform-box:fill-box;transform-origin:50% 100%;animation:lpTriDrop .9s cubic-bezier(.34,1.56,.64,1) .35s backwards}
.lpl-swoosh{animation:lpSweep 1.1s cubic-bezier(.65,0,.35,1) .45s backwards}
.lpl-name{transform-box:fill-box;animation:lpFadeUp .8s cubic-bezier(.16,1,.3,1) .2s backwards}
.lpl-tag{transform-box:fill-box;animation:lpFadeUp .8s cubic-bezier(.16,1,.3,1) .8s backwards}

/* ---- card ---- */
.lp-card-wrap{position:relative;width:min(100%,560px);animation:lpInScale .95s cubic-bezier(.16,1,.3,1) .15s backwards}
.lp-card-glow{position:absolute;inset:6% -5% -5%;border-radius:48px;pointer-events:none;will-change:transform,opacity;
  background:radial-gradient(closest-side,rgba(124,58,237,.34),rgba(59,130,246,.16) 60%,transparent);animation:lpGlow 6s ease-in-out infinite}
.lp-card{position:relative;box-sizing:border-box;border-radius:32px;
  padding:clamp(22px,3.8vh,44px) clamp(22px,2.6vw,46px) clamp(20px,3vh,34px);
  background:linear-gradient(160deg,rgba(255,255,255,.9),rgba(255,255,255,.72));
  -webkit-backdrop-filter:blur(20px) saturate(160%);backdrop-filter:blur(20px) saturate(160%);
  box-shadow:0 34px 80px -30px rgba(67,56,202,.5),0 12px 30px -18px rgba(15,23,42,.18),inset 0 1px 0 rgba(255,255,255,.95)}
.lp-card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;
  background:linear-gradient(140deg,rgba(167,139,250,.95),rgba(255,255,255,.7) 32%,rgba(255,255,255,.35) 62%,rgba(96,165,250,.95));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.lp-card.is-shaking{animation:lpShake .5s cubic-bezier(.36,.07,.19,.97)}
.lp-lock{position:relative;width:clamp(58px,8.4vh,82px);height:clamp(58px,8.4vh,82px);margin:0 auto clamp(10px,1.8vh,18px);
  border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 30% 25%,#F6F2FF,#E2D8FF);box-shadow:0 14px 30px -14px rgba(124,58,237,.65),inset 0 0 0 6px rgba(255,255,255,.65)}
.lp-lock::before,.lp-lock::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid rgba(124,58,237,.35);
  animation:lpPulseRing 3.2s ease-out infinite}
.lp-lock::after{animation-delay:1.6s}
.lp-lock svg{width:42%;height:42%}
.lp-shackle{transform-box:fill-box;transform-origin:50% 100%;animation:lpShackle .8s cubic-bezier(.34,1.56,.64,1) .7s backwards}
.lp-card.is-loading .lp-shackle{animation:lpShackleBob .9s ease-in-out infinite}
.lp-title{margin:0 0 8px;text-align:center;font-weight:800;font-size:clamp(24px,3.6vh,36px);letter-spacing:.06em;text-transform:uppercase;color:#0B1640}
.lp-desc{margin:0 auto clamp(16px,3vh,28px);text-align:center;font-size:clamp(13.5px,min(1.05vw,2vh),15.5px);line-height:1.55;color:#1E2A4A;max-width:38ch}

/* ---- inputs (floating labels, animated focus border) ---- */
.lp-field{margin-bottom:clamp(10px,1.6vh,16px)}
.lp-input-box{position:relative;border-radius:18px;background:rgba(255,255,255,.92);
  transition:transform .3s cubic-bezier(.16,1,.3,1),box-shadow .3s ease}
.lp-input-box::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:2px;pointer-events:none;opacity:0;
  background:linear-gradient(120deg,#7C3AED,#6366F1,#3B82F6,#A78BFA,#7C3AED);background-size:300% 100%;
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);transition:opacity .3s ease}
.lp-input-box:focus-within{transform:translateY(-1px);box-shadow:0 0 0 5px rgba(124,92,250,.12),0 12px 26px -16px rgba(79,70,229,.6)}
.lp-input-box:focus-within::after{opacity:1;animation:lpBorderFlow 3s linear infinite}
.lp-input-icon{position:absolute;left:18px;top:50%;transform:translateY(-50%);color:#56607F;pointer-events:none;z-index:1;
  transition:color .25s ease,transform .3s cubic-bezier(.34,1.56,.64,1)}
.lp-input-box:focus-within .lp-input-icon{color:#6D28D9;transform:translateY(-50%) scale(1.1)}
.lp-input{display:block;width:100%;box-sizing:border-box;height:var(--in-h,58px);padding:16px 56px 0 54px;border-radius:inherit;
  border:1.5px solid #DCE2F2;background:transparent;color:#0B1640;font-family:inherit;font-size:16px;font-weight:600;outline:none;
  transition:border-color .25s ease,background-color .25s ease}
.lp-input:hover{border-color:#C6CCEA}
.lp-input-box:focus-within .lp-input{border-color:transparent}
.lp-input:-webkit-autofill{-webkit-box-shadow:0 0 0 40px #fff inset;-webkit-text-fill-color:#0B1640}
.lp-float-label{position:absolute;left:54px;top:50%;transform:translateY(-50%);transform-origin:left center;pointer-events:none;
  color:#56607F;font-size:15.5px;font-weight:500;white-space:nowrap;
  transition:transform .25s cubic-bezier(.16,1,.3,1),color .25s ease,font-weight .25s}
.lp-input:focus + .lp-float-label,.lp-input:not(:placeholder-shown) + .lp-float-label,.lp-input:-webkit-autofill + .lp-float-label{
  transform:translateY(-118%) scale(.76);color:#6D28D9;font-weight:700}
.lp-input-box.is-invalid .lp-input{border-color:#EF4444;background:rgba(254,242,242,.75)}
.lp-input-box.is-invalid .lp-float-label,.lp-input-box.is-invalid .lp-input-icon{color:#DC2626}
.lp-input-box.is-invalid:focus-within{box-shadow:0 0 0 5px rgba(239,68,68,.12)}
.lp-input[readonly]{cursor:progress}
.lp-eye{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:42px;height:42px;border:0;border-radius:12px;z-index:1;
  background:transparent;color:#3E4868;cursor:pointer;transition:background-color .2s ease,color .2s ease}
.lp-eye:hover{background:#F1EEFF;color:#6D28D9}
.lp-eye:focus-visible{outline:2px solid #7C5CFA;outline-offset:1px}
.lp-eye svg{position:absolute;left:50%;top:50%;margin:-10px 0 0 -10px;transition:opacity .25s ease,transform .3s cubic-bezier(.34,1.56,.64,1)}
.lp-eye .i-hide{opacity:0;transform:scale(.5) rotate(-30deg)}
.lp-eye.is-on .i-show{opacity:0;transform:scale(.5) rotate(30deg)}
.lp-eye.is-on .i-hide{opacity:1;transform:none}
.lp-field-error{display:flex;align-items:center;gap:6px;margin:7px 4px 0;font-size:12.5px;font-weight:600;color:#B91C1C;
  animation:lpFadeDown .25s ease backwards}
.lp-alert{display:flex;gap:10px;align-items:flex-start;padding:11px 14px;border-radius:14px;margin:2px 0 clamp(12px,1.8vh,16px);
  font-size:13.5px;font-weight:600;line-height:1.45;animation:lpFadeDown .3s cubic-bezier(.16,1,.3,1) backwards}
.lp-alert svg{flex:none;margin-top:1px}
.lp-alert.is-error{background:linear-gradient(135deg,#FEF2F2,#FFF5F5);color:#B91C1C;border:1px solid #FECACA;box-shadow:0 10px 24px -18px rgba(220,38,38,.6)}
.lp-alert.is-notice{background:#EFF6FF;color:#1E40AF;border:1px solid #BFDBFE}

/* ---- buttons ---- */
.lp-btn{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;
  height:var(--btn-h,56px);border-radius:18px;border:0;overflow:hidden;font-family:inherit;font-size:16px;font-weight:800;
  letter-spacing:.08em;text-transform:uppercase;cursor:pointer;text-decoration:none;
  transition:transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .3s ease,background-position .6s ease}
.lp-btn-primary{color:#fff;background:linear-gradient(100deg,#7C3AED 0%,#6366F1 45%,#3B82F6 100%);background-size:180% 100%;
  background-position:0% 0;box-shadow:0 16px 34px -14px rgba(99,102,241,.8),inset 0 1px 0 rgba(255,255,255,.25)}
.lp-btn-primary:hover{background-position:100% 0;transform:translateY(-2px) scale(1.02);
  box-shadow:0 22px 44px -14px rgba(99,102,241,.9),0 0 0 4px rgba(124,92,250,.14),inset 0 1px 0 rgba(255,255,255,.3)}
.lp-btn-primary:active{transform:translateY(0) scale(.98);transition-duration:.1s}
.lp-btn-primary:focus-visible{outline:3px solid rgba(124,92,250,.55);outline-offset:3px}
.lp-btn-primary:disabled{cursor:progress;transform:none}
.lp-btn-shine{position:absolute;top:0;bottom:0;left:-45%;width:35%;opacity:0;pointer-events:none;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:skewX(-20deg)}
.lp-btn-primary:hover .lp-btn-shine{animation:lpBtnShine .9s ease}
.lp-btn-primary[aria-busy="true"] .lp-btn-shine{animation:lpBtnShine 1.3s linear infinite}
.lp-btn-arrow{transition:transform .35s cubic-bezier(.34,1.56,.64,1);animation:lpNudge 2.6s ease-in-out 2s infinite}
.lp-btn-primary:hover .lp-btn-arrow{animation:none;transform:translateX(6px)}
.lp-spinner{width:20px;height:20px;box-sizing:border-box;border-radius:50%;border:2.5px solid rgba(255,255,255,.35);
  border-top-color:#fff;animation:spin .7s linear infinite}
.lp-secure{display:flex;align-items:center;gap:10px;margin:clamp(14px,2.4vh,22px) 0 clamp(10px,1.8vh,16px);color:#1E2A4A;font-size:13px;font-weight:600}
.lp-secure::before,.lp-secure::after{content:"";flex:1;height:1px}
.lp-secure::before{background:linear-gradient(90deg,transparent,#CFD6EC)}
.lp-secure::after{background:linear-gradient(90deg,#CFD6EC,transparent)}
.lp-secure svg{color:#16A34A}
.lp-forgot{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:clamp(44px,6vh,52px);padding:8px 14px;
  box-sizing:border-box;border-radius:16px;border:1px solid rgba(167,139,250,.25);background:rgba(243,240,255,.85);color:#5B21B6;
  font-family:inherit;font-size:15px;font-weight:700;cursor:pointer;
  transition:background-color .25s ease,border-color .25s ease,transform .3s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease}
.lp-forgot svg{transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
.lp-forgot:hover{background:#ECE5FF;border-color:#C4B5FD;transform:translateY(-2px);box-shadow:0 12px 24px -16px rgba(124,58,237,.6)}
.lp-forgot:hover svg{transform:rotate(-15deg) scale(1.1)}
.lp-forgot:focus-visible{outline:3px solid rgba(124,92,250,.55);outline-offset:2px}

/* ================= building scene ================= */
.lp-art{position:relative;justify-self:center;width:100%;max-width:min(660px,calc((100vh - 64px) * .96));min-width:0;
  animation:lpInRight 1.05s cubic-bezier(.16,1,.3,1) .3s backwards}
.lp-art-box{position:relative;width:100%;aspect-ratio:1/1.02;container-type:inline-size}
.lp-art-glow{position:absolute;left:8%;top:10%;width:84%;height:74%;border-radius:50%;will-change:transform,opacity;
  background:radial-gradient(closest-side,rgba(139,92,246,.34),rgba(96,165,250,.18) 55%,transparent);animation:lpGlow 7s ease-in-out infinite}
.lp-px{position:absolute;inset:0;will-change:transform;transition:transform .7s cubic-bezier(.16,1,.3,1);
  transform:translate3d(calc(var(--px,0) * var(--depth,10) * 1px),calc(var(--py,0) * var(--depth,10) * 1px),0)}
.lp-building{position:absolute;left:9%;top:5%;width:86%}
.lp-building-svg{display:block;width:100%;height:auto;overflow:visible}
.lp-ground{position:absolute;left:14%;right:5%;bottom:4%;height:8%;border-radius:50%;
  background:radial-gradient(closest-side,rgba(79,70,229,.3),transparent);animation:lpShadow 7s ease-in-out infinite}
.lp-win{opacity:.15;animation:lpWin 5.5s ease-in-out infinite}
.lp-shine{transform-box:fill-box;transform:translateX(-110%);animation:lpShineSweep 8s ease-in-out 1.5s infinite}
.lp-beacon{animation:lpBlink 2.4s ease-in-out infinite}
.lp-anim-float-slow{animation:lpFloat 7s ease-in-out infinite;--amp:-12px}
.lp-anim-float-a{animation:lpFloat 6s ease-in-out infinite;--amp:-12px}
.lp-anim-float-b{animation:lpFloat 7.6s ease-in-out -2.4s infinite;--amp:-15px}
.lp-anim-float-c{animation:lpFloat 5.4s ease-in-out -1s infinite;--amp:-10px}
.lp-glass-card{position:relative;box-sizing:border-box;border-radius:3.6cqw;padding:3.2cqw;
  background:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.95);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  box-shadow:0 24px 46px -24px rgba(55,48,163,.6),inset 0 1px 0 #fff}
.lp-gc-head{display:flex;align-items:center;gap:2cqw;margin-bottom:2.4cqw;height:3cqw}
.lp-gc-dot{width:2.4cqw;height:2.4cqw;border-radius:50%;background:linear-gradient(135deg,#7C3AED,#3B82F6);flex:none}
.lp-gc-bar{height:1.5cqw;border-radius:99px;background:#DCE2FB}
.lp-gc-bar.w60{width:58%}
.lp-gc-bar.w30{width:24%;margin-left:auto}
.lp-gc-title{font-size:2.7cqw;font-weight:800;color:#312E81;letter-spacing:.02em}
.lp-pos-line{inset:auto;top:2%;left:-2%;width:41%}
.lp-pos-bars{inset:auto;bottom:7%;left:-4%;width:45%}
.lp-pos-gem{inset:auto;top:0;right:0;width:20%}
.lp-pos-chip{inset:auto;bottom:0;right:3%}
.lp-line-chart{display:block;width:100%;height:15cqw;overflow:visible}
.lp-line-path{stroke-dasharray:1;stroke-dashoffset:1;animation:lpDraw 1.9s cubic-bezier(.65,0,.35,1) 1.1s forwards}
.lp-line-area{opacity:0;animation:lpFadeIn 1s ease 2.4s forwards}
.lp-line-pulse{position:absolute;right:2.2cqw;top:8.3cqw;width:2cqw;height:2cqw;border-radius:50%;background:#3B82F6;
  box-shadow:0 0 0 .5cqw rgba(255,255,255,.9)}
.lp-line-pulse::after{content:"";position:absolute;inset:0;border-radius:50%;background:#3B82F6;animation:lpPing 2s ease-out 3s infinite}
.lp-bars{display:flex;align-items:flex-end;gap:2.2cqw;height:17cqw}
.lp-bar-col{flex:1;height:100%;display:flex;align-items:flex-end;transform-origin:50% 100%;
  animation:lpGrow 1s cubic-bezier(.34,1.56,.64,1) calc(1s + var(--i) * .1s) backwards}
.lp-bar{display:block;width:100%;height:calc(var(--h) * 100%);border-radius:1.4cqw 1.4cqw .6cqw .6cqw;transform-origin:50% 100%;
  background:linear-gradient(180deg,#A78BFA,#6366F1 60%,#3B82F6);animation:lpBarPulse 3.4s ease-in-out calc(2.2s + var(--i) * .28s) infinite}
.lp-bar-col:last-child .lp-bar{background:linear-gradient(180deg,#7C3AED,#4F46E5);box-shadow:0 0 2.4cqw rgba(124,58,237,.55)}
.lp-gem{position:relative;width:100%;aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 35% 30%,#fff,rgba(255,255,255,.82));border:1px solid #fff;perspective:420px;
  box-shadow:0 22px 44px -20px rgba(79,70,229,.6),0 0 0 6px rgba(255,255,255,.35)}
.lp-gem-spin{width:60%;transform-style:preserve-3d;animation:lpGemSpin 7s ease-in-out infinite}
.lp-gem-spin svg{display:block;width:100%;height:auto;filter:drop-shadow(0 6px 8px rgba(79,70,229,.35))}
.lp-gem::after{content:"";position:absolute;top:14%;right:16%;width:16%;height:16%;
  background:linear-gradient(135deg,#fff,#C4B5FD);
  clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:lpTwinkle 2.8s ease-in-out infinite}
.lp-chip{display:inline-flex;align-items:center;gap:1.6cqw;padding:1.9cqw 3.2cqw 1.9cqw 2.6cqw;border-radius:999px;white-space:nowrap;
  background:rgba(255,255,255,.9);border:1px solid #fff;font-size:2.8cqw;font-weight:700;color:#0B1640;
  box-shadow:0 18px 36px -20px rgba(55,48,163,.6)}
.lp-chip svg{width:3.3cqw;height:3.3cqw;color:#16A34A;flex:none}
.lp-chip-dot{position:relative;width:1.7cqw;height:1.7cqw;border-radius:50%;background:#22C55E;flex:none}
.lp-chip-dot::after{content:"";position:absolute;inset:0;border-radius:50%;background:#22C55E;animation:lpPing 2s ease-out infinite}
.lp-spark{position:absolute;width:2.6cqw;height:2.6cqw;background:linear-gradient(135deg,#A78BFA,#60A5FA);
  clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:lpTwinkle 3.6s ease-in-out infinite}
.lp-spark.s1{top:15%;left:50%}
.lp-spark.s2{top:47%;right:0;animation-delay:-1.2s}
.lp-spark.s3{top:42%;left:1%;animation-delay:-2.4s;width:2cqw;height:2cqw}

/* ================= "Forgot ID or Password?" popup ================= */
.lp-modal-backdrop{position:fixed;inset:0;z-index:100;display:flex;padding:16px;box-sizing:border-box;overflow-y:auto;
  background:radial-gradient(circle at 50% 40%,rgba(76,29,149,.22),rgba(15,23,42,.46));
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:lpFadeIn .25s ease both}
.lp-modal{position:relative;width:min(460px,100%);box-sizing:border-box;margin:auto;padding:36px clamp(20px,5vw,34px) 30px;
  border-radius:28px;text-align:center;overflow:hidden;font-family:'Inter',system-ui,sans-serif;color:#0B1640;
  background:linear-gradient(160deg,rgba(255,255,255,.95),rgba(255,255,255,.84));border:1px solid rgba(255,255,255,.95);
  -webkit-backdrop-filter:blur(20px) saturate(160%);backdrop-filter:blur(20px) saturate(160%);
  box-shadow:0 40px 90px -30px rgba(30,27,75,.6),inset 0 1px 0 #fff;animation:lpModalIn .5s cubic-bezier(.34,1.4,.64,1) both}
.lp-modal::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,#7C3AED,#6366F1,#3B82F6)}
.lp-modal-backdrop.is-closing{animation:lpFadeOut .2s ease both}
.lp-modal.is-closing{animation:lpModalOut .2s ease both}
.lp-modal > *:not(.lp-modal-close){animation:lpFadeUp .4s cubic-bezier(.16,1,.3,1) backwards}
.lp-modal > :nth-child(2){animation-delay:.05s}
.lp-modal > :nth-child(3){animation-delay:.1s}
.lp-modal > :nth-child(4){animation-delay:.14s}
.lp-modal > :nth-child(5){animation-delay:.18s}
.lp-modal > :nth-child(6){animation-delay:.24s}
.lp-modal > :nth-child(7){animation-delay:.28s}
.lp-modal-close{position:absolute;top:14px;right:14px;width:40px;height:40px;border-radius:12px;border:0;background:transparent;z-index:1;
  color:#1E2A4A;cursor:pointer;display:flex;align-items:center;justify-content:center;
  transition:background-color .2s ease,color .2s ease,transform .3s cubic-bezier(.34,1.56,.64,1)}
.lp-modal-close:hover{background:#F3F0FF;color:#6D28D9;transform:rotate(90deg)}
.lp-modal-close:focus-visible{outline:3px solid rgba(124,92,250,.55);outline-offset:1px}
.lp-modal-icon{position:relative;width:58px;height:58px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  color:#fff;background:linear-gradient(135deg,#7C3AED,#4F46E5);box-shadow:0 14px 26px -10px rgba(124,58,237,.75)}
.lp-modal-icon::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid rgba(124,58,237,.45);animation:lpPulseRing 2.6s ease-out .5s infinite}
.lp-modal-title{margin:0 0 10px;font-size:clamp(21px,4.6vw,25px);font-weight:800;letter-spacing:-.02em;color:#0B1640}
.lp-modal-text{margin:0;font-size:14.5px;line-height:1.55;color:#1E2A4A}
.lp-admins{list-style:none;margin:18px 0;padding:6px;border-radius:20px;background:linear-gradient(135deg,#F4F0FF,#EDF1FF);
  display:flex;flex-direction:column;gap:6px}
.lp-admin{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.85);text-align:left;
  transition:transform .3s cubic-bezier(.16,1,.3,1),box-shadow .3s ease;
  animation:lpInLeft .45s cubic-bezier(.16,1,.3,1) calc(.2s + var(--i) * .08s) backwards}
.lp-admin:hover{transform:translateX(4px);box-shadow:0 10px 22px -16px rgba(79,70,229,.6)}
.lp-admin-icon{width:42px;height:42px;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,#EDE9FE,#E0E7FF);color:#6D28D9}
.lp-admin-name{font-size:17px;font-weight:700;color:#0B1640;overflow-wrap:anywhere}
.lp-modal-foot{margin-bottom:22px}
.lp-modal .lp-btn{text-transform:none;letter-spacing:0;font-size:16.5px;font-weight:700}

/* ================= keyframes ================= */
@keyframes lpFadeIn{from{opacity:0}to{opacity:1}}
@keyframes lpFadeOut{from{opacity:1}to{opacity:0}}
@keyframes lpFadeUp{from{opacity:0;transform:translateY(14px)}}
@keyframes lpFadeDown{from{opacity:0;transform:translateY(-6px)}}
@keyframes lpInLeft{from{opacity:0;transform:translateX(-44px)}}
@keyframes lpInRight{from{opacity:0;transform:translateX(60px)}}
@keyframes lpInScale{from{opacity:0;transform:translateY(18px) scale(.94)}}
@keyframes lpGrowX{from{transform:scaleX(0)}}
@keyframes lpTriDrop{from{opacity:0;transform:translateY(-55%) rotate(-14deg)}}
@keyframes lpSweep{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes lpGradText{to{background-position:250% 0}}
@keyframes lpBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes lpFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,var(--amp,-10px),0)}}
@keyframes lpShadow{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.9);opacity:.7}}
@keyframes lpGlow{0%,100%{opacity:.75;transform:scale(.97)}50%{opacity:1;transform:scale(1.04)}}
@keyframes lpAurora{0%{transform:translate3d(-3%,-2%,0) rotate(0deg) scale(1)}50%{transform:translate3d(3%,2%,0) rotate(6deg) scale(1.06)}100%{transform:translate3d(-2%,3%,0) rotate(-4deg) scale(1.02)}}
@keyframes lpBeam{0%,100%{opacity:0;transform:translateX(-40%) rotate(20deg)}50%{opacity:.8;transform:translateX(40%) rotate(20deg)}}
@keyframes lpBlobA{0%,100%{transform:rotate(-14deg) scale(1)}50%{transform:rotate(-5deg) scale(1.07) translate(18px,12px)}}
@keyframes lpBlobB{0%,100%{transform:rotate(-10deg) scale(1)}50%{transform:rotate(-2deg) scale(1.06) translate(-20px,-10px)}}
@keyframes lpDrift{0%,100%{transform:translate3d(0,0,0) rotate(0)}33%{transform:translate3d(14px,-22px,0) rotate(8deg)}66%{transform:translate3d(-12px,-8px,0) rotate(-6deg)}}
@keyframes lpRise{0%{opacity:0;transform:translate3d(0,0,0)}12%{opacity:.9}80%{opacity:.6}100%{opacity:0;transform:translate3d(var(--dx),-58vh,0)}}
@keyframes lpWaveX{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}
@keyframes lpPulseRing{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.6);opacity:0}}
@keyframes lpShackle{from{transform:translateY(-22%)}}
@keyframes lpShackleBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-14%)}}
@keyframes lpShake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-8px)}40%,60%{transform:translateX(8px)}}
@keyframes lpBorderFlow{to{background-position:300% 0}}
@keyframes lpBtnShine{0%{opacity:1;transform:skewX(-20deg) translateX(0)}100%{opacity:1;transform:skewX(-20deg) translateX(460%)}}
@keyframes lpNudge{0%,60%,100%{transform:translateX(0)}30%{transform:translateX(5px)}}
@keyframes lpWin{0%,100%{opacity:.12}50%{opacity:.95}}
@keyframes lpShineSweep{0%{transform:translateX(-110%)}45%,100%{transform:translateX(120%)}}
@keyframes lpBlink{0%,100%{opacity:1}50%{opacity:.2}}
@keyframes lpDraw{to{stroke-dashoffset:0}}
@keyframes lpPing{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.6);opacity:0}}
@keyframes lpGrow{from{transform:scaleY(0)}}
@keyframes lpBarPulse{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.8)}}
@keyframes lpGemSpin{0%,100%{transform:rotateY(-30deg) rotateZ(-5deg)}50%{transform:rotateY(30deg) rotateZ(5deg)}}
@keyframes lpTwinkle{0%,100%{opacity:.25;transform:scale(.6) rotate(0)}50%{opacity:1;transform:scale(1) rotate(45deg)}}
@keyframes lpModalIn{from{opacity:0;transform:translateY(26px) scale(.9)}to{opacity:1;transform:none}}
@keyframes lpModalOut{from{opacity:1;transform:none}to{opacity:0;transform:translateY(12px) scale(.95)}}

/* the popup covers the page: pause everything behind it meanwhile (the popup itself lives outside .lp) */
.lp.is-paused *,.lp.is-paused *::before,.lp.is-paused *::after{animation-play-state:paused !important}

/* ================= tablet: welcome + small building | card ================= */
@media (max-width:1180px) and (min-width:861px){
  .lp-main{grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);grid-template-areas:"welcome center" "art center";row-gap:12px;max-width:1080px}
  .lp-welcome{grid-area:welcome;align-self:end;padding-left:0}
  .lp-center{grid-area:center}
  .lp-art{grid-area:art;align-self:start;justify-self:start;max-width:min(290px,33vh)}
  .lp-pos-chip,.lp-orb{display:none}
  .lp-hello{font-size:clamp(38px,5vw,56px)}
  .lp-sub{margin-bottom:18px}
  .lp-feature-desc{display:none}
  .lp-features{gap:10px}
}
/* ================= phone: logo, greeting, card, features ================= */
@media (max-width:860px){
  .lp-main{display:flex;flex-direction:column;align-items:center;gap:16px;padding:26px 16px 34px}
  .lp-welcome,.lp-center{display:contents}
  .lp-logo{order:1;width:min(270px,74vw)}
  .lp-hello{order:2;text-align:center;font-size:clamp(30px,8.4vw,46px);line-height:1.05;letter-spacing:-.025em}
  .lp-hello-line{display:inline}
  .lp-accent{display:none}
  .lp-sub{order:3;text-align:center;margin:-6px auto 4px;font-size:15.5px;max-width:34ch}
  .lp-card-wrap{order:4;width:min(100%,480px)}
  .lp-features{order:5;flex-direction:row;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:4px;max-width:none}
  .lp-feature{padding:5px 13px 5px 5px;border-radius:999px;gap:8px}
  .lp-feature:hover{transform:none}
  .lp-feature-icon{width:32px;height:32px;border-radius:999px}
  .lp-feature-icon svg{width:16px;height:16px}
  .lp-feature-title{font-size:13px}
  .lp-feature-desc{display:none}
  .lp-art{display:none}
  .lp-blob-tl{width:340px;height:260px;left:-190px;top:-170px}
  .lp-blob-br{width:440px;height:250px;right:-230px;bottom:-170px}
  .lp-dots-tr,.lp-ring,.lp-orb,.lp-beam,.lp-tri-outline{display:none}
  .lp-glass-sq{width:60px;height:60px;border-radius:18px}
  .lp-dots{width:110px;height:80px}
  .lp-waves{height:18vh}
}
@media (max-width:420px){
  .lp-card{padding:24px 18px 22px;border-radius:24px}
  .lp-input,.lp-btn{font-size:15px}
  .lp-admin-name{font-size:16px}
}

/* ================= reduce motion: no movement at all ================= */
@media (prefers-reduced-motion: reduce){
  .lp *,.lp *::before,.lp *::after,.lp-modal-backdrop,.lp-modal,.lp-modal *,.lp-modal *::before,.lp-modal *::after{
    animation:none !important;transition-duration:.01ms !important}
  .lp-line-path{stroke-dashoffset:0}
  .lp-line-area{opacity:1}
  .lp-px{transform:none}
}
`;
