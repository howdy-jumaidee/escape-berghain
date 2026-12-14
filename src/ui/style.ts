// UI styles, injected once. Minimal: no HUD. One typeface, Fragment Mono, like the poster.
// Text only appears when you touch something: an object, a clue, a special NPC.
//
// Design system rules (follow these for any new UI text):
// 1. Spacing comes only from the --s-* scale (4 px base, 8 px rhythm). No one-off pixel values.
// 2. Type comes only from the --t-* scale. Nothing smaller than --t-xs (12 px).
// 3. Text colour is --text-1 (primary), --text-2 (secondary) or --text-3 (hints). All pass WCAG AA
//    (4.5:1) on black. Never go darker than --text-3 for anything the player must read.
// 4. Text over the 3D scene always gets --legible (shadow) or a dark backdrop. The world is blurred and
//    wobbling from the trip; the text never is. It's DOM on top of the post effects, so keep it that way.
// 5. Reading width: body text max --measure (62ch). Short goal lines stay on one line where they fit.
// 6. Line height: --lh-body for sentences, --lh-tight for display and labels.
// 7. CSS comments only (slash-star). A JS-style double-slash comment inside this string silently kills
//    the next rule: that's how the title spacing broke before.
const F = `${import.meta.env.BASE_URL}fonts/`;

export const css = /* css */ `
@font-face { font-family: "Fragment Mono"; src: url("${F}FragmentMono-Regular.woff2") format("woff2"), url("${F}FragmentMono-Regular.ttf") format("truetype"); font-display: block; }

:root {
  --mono: "Fragment Mono", ui-monospace, Menlo, monospace;
  --ink: #000;
  --paper: #ececec;
  --alarm: #ff2a1a;

  /* Text colours, contrast on #000: 16.4:1, 11.1:1, 7.4:1. */
  --text-1: #ececec;
  --text-2: #c4c4c4;
  --text-3: #9a9a9a;
  --dim: var(--text-3);
  --line: rgba(255, 255, 255, 0.16);

  /* Spacing: 4 px base, 8 px rhythm. */
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 24px;
  --s-6: 32px;
  --s-7: 48px;
  --s-8: 64px;

  /* Type scale. */
  --t-xs: 12px;
  --t-sm: 14px;
  --t-md: 16px;
  --t-lg: 19px;
  --t-xl: 24px;
  --t-display: clamp(44px, 8vw, 112px);
  --lh-tight: 1.1;
  --lh-body: 1.55;
  --track-label: 0.18em;
  --measure: 62ch;

  /* #324: caption/dialogue size from the settings panel (small 0.85, normal 1, large 1.25). Set on <html> by settings.ts. */
  --eb-caption-scale: 1;

  /* Text over the moving, blurred scene. */
  --legible: 0 0 2px #000, 0 0 8px #000, 0 0 18px rgba(0, 0, 0, 0.85);
  --scrim: rgba(0, 0, 0, 0.62);
}
.eb-ui { position: fixed; inset: 0; pointer-events: none; font-family: var(--mono); color: var(--text-1);
  -webkit-font-smoothing: antialiased; }
.eb-ui * { box-sizing: border-box; }

/* Captions: what you find, what the spirit guide says. Low and compact so the middle of the room stays clear. */
.eb-say { position: absolute; left: 50%; bottom: 11%; z-index: 4; transform: translateX(-50%);
  max-width: min(var(--measure), calc(100vw - 2 * var(--s-4))); padding: var(--s-2) var(--s-4);
  background: var(--scrim); border-radius: 2px; text-align: center; text-wrap: balance;
  font: 400 var(--t-sm)/var(--lh-body) var(--mono); color: var(--text-1); text-shadow: var(--legible);
  font-size: calc(var(--t-sm) * var(--eb-caption-scale));
  opacity: 0; transition: opacity 0.4s; }
.eb-say.on { opacity: 1; }
.eb-say:empty { display: none; }
.eb-ui.touch .eb-say { top: max(var(--s-2), env(safe-area-inset-top)); bottom: auto;
  max-width: min(44ch, calc(100vw - 260px)); padding: var(--s-1) var(--s-3);
  font-size: calc(var(--t-xs) * var(--eb-caption-scale)); line-height: 1.35; }

/* View toggle reminder: quiet, bottom right, still readable. */
.eb-view-hint { position: absolute; right: var(--s-5); bottom: var(--s-5); font: 400 var(--t-xs)/var(--lh-tight) var(--mono);
  color: var(--text-3); text-shadow: var(--legible); opacity: 0; transition: opacity 2.2s ease; }
.eb-view-hint.on { opacity: 1; }
/* #69: in a face-to-face conversation the talk box spans the full width at the bottom. */
.eb-ui.talking .eb-view-hint { display: none; }

/* Interact prompt: a small frosted-glass keycap row, bottom centre. Fade in fast, out slow. */
.eb-prompt { position: absolute; left: 50%; bottom: var(--s-6); transform: translateX(-50%); display: flex; align-items: center; gap: var(--s-2);
  padding: var(--s-2) var(--s-3); border-radius: 6px; background: rgba(20, 20, 24, 0.38); border: 1px solid rgba(255, 255, 255, 0.14);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2);
  opacity: 0; transition: opacity 0.25s ease-out; z-index: 4; }
.eb-prompt.on { opacity: 1; transition-duration: 0.15s; }
.eb-ui.talking .eb-prompt { display: none; }
.eb-prompt kbd { border: 1px solid var(--line); border-radius: 3px; padding: 2px 8px; font: 400 var(--t-xs)/1.4 var(--mono); color: var(--text-1); }
.eb-prompt span { font: 400 var(--t-sm)/var(--lh-tight) var(--mono); color: var(--text-2); }

/* Help box: one small, quiet frosted-glass panel, top left. Wide enough for "MEMORIES  1 / 5 recovered"
   on one line and for the glasses hint to break after "under the". All text stays at the 12 px minimum.
   Dim when idle, full when it has news. Off on the title (until intro:land), hidden in face to face talks and endings. */
.eb-help { position: absolute; left: var(--s-4); top: var(--s-4); width: 280px;
  max-width: calc(100vw - 2 * var(--s-4)); z-index: 3; }
.eb-help.off { display: none; }
.eb-ui.talking .eb-help, .eb-ui.zen .eb-help { display: none; }
.eb-help-panel { background: rgba(20, 20, 24, 0.38); border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px; padding: var(--s-2) var(--s-3); opacity: 0.45; transition: opacity 0.6s;
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2); }
.eb-help.live .eb-help-panel { opacity: 1; }
.eb-help.closed .eb-help-panel { display: none; }
.eb-help-head { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); margin-bottom: var(--s-2); }
.eb-help-label { font: 400 var(--t-xs)/var(--lh-tight) var(--mono);
  letter-spacing: var(--track-label); text-transform: uppercase; color: var(--text-3); text-shadow: var(--legible); }
.eb-help-count { margin-left: auto; font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-3);
  text-shadow: var(--legible); white-space: nowrap; }
.eb-help-hide { all: unset; box-sizing: border-box; pointer-events: auto; cursor: pointer; flex: none;
  padding: 2px var(--s-2); border: 1px solid var(--line); border-radius: 3px;
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible); }
.eb-help-hide:hover, .eb-help-hide:active { border-color: var(--text-1); color: #fff; background: rgba(255, 255, 255, 0.12); }
.eb-help-kicker { margin: 0 0 var(--s-1); font: 400 var(--t-xs)/var(--lh-tight) var(--mono);
  letter-spacing: var(--track-label); text-transform: uppercase; color: var(--text-3); text-shadow: var(--legible); }
.eb-help-tip, .eb-help-mission { margin: 0; font: 400 var(--t-xs)/1.4 var(--mono);
  color: var(--text-2); text-shadow: var(--legible); }
.eb-help-mission { margin-bottom: var(--s-2); color: var(--text-2); }
.eb-help-list { display: grid; gap: 0; }
.eb-help-socks { margin-top: var(--s-2); font: 400 var(--t-xs)/1.45 var(--mono); color: var(--text-3); }
.eb-help-item { display: flex; gap: var(--s-1); align-items: baseline; font: 400 var(--t-xs)/1.45 var(--mono);
  color: var(--text-2); text-shadow: var(--legible); }
.eb-help-item .tick { flex: none; width: 1ch; text-align: center; }
.eb-help-item.done { color: var(--text-1); }
.eb-help.tips .eb-help-kicker, .eb-help.tips .eb-help-mission, .eb-help.tips .eb-help-list, .eb-help.tips .eb-help-count, .eb-help.tips .eb-help-socks { display: none; }
.eb-help:not(.tips) .eb-help-tip { display: none; }
/* Closed: only a tiny clickable tab in the same corner. */
.eb-help-tab { all: unset; box-sizing: border-box; display: none; pointer-events: auto; cursor: pointer;
  padding: var(--s-1) var(--s-2); background: rgba(20, 20, 24, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 6px;
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible);
  opacity: 0.7; transition: opacity 0.6s;
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2); }
.eb-help.closed .eb-help-tab { display: inline-block; }
.eb-help.live .eb-help-tab { opacity: 1; }

/* Settings panel (#324): Esc on desktop (game pauses while open), a row in the touch ⋯ menu on phones.
   A centred frosted-glass card on a dim backdrop, above help/map/touch (z 3-7), below title and endings (z 10). */
.eb-settings { display: none; position: absolute; inset: 0; z-index: 8; place-items: center;
  padding: var(--s-4); background: rgba(0, 0, 0, 0.55); pointer-events: auto; }
.eb-settings.on { display: grid; }
.eb-settings-panel { width: min(340px, 100%); max-height: calc(100% - 2 * var(--s-4)); overflow-y: auto;
  padding: var(--s-4); border-radius: 8px;
  background: rgba(20, 20, 24, 0.72); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(12px) saturate(1.2); backdrop-filter: blur(12px) saturate(1.2); }
.eb-settings-head { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); }
.eb-settings-title { font: 400 var(--t-sm)/var(--lh-tight) var(--mono); letter-spacing: var(--track-label);
  text-transform: uppercase; color: var(--text-1); }
.eb-settings-row { display: grid; gap: var(--s-2); margin-top: var(--s-4); }
.eb-settings-label { font: 400 var(--t-xs)/var(--lh-tight) var(--mono); letter-spacing: 0.08em; color: var(--text-2); }
.eb-settings-slider { width: 100%; accent-color: var(--text-1); cursor: pointer; }
.eb-settings-choices { display: flex; flex-wrap: wrap; gap: var(--s-2); }
.eb-settings-choice, .eb-settings-toggle { all: unset; box-sizing: border-box; pointer-events: auto; cursor: pointer;
  padding: var(--s-1) var(--s-3); border: 1px solid var(--line); border-radius: 6px;
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); }
.eb-settings-choice:hover, .eb-settings-choice:focus-visible,
.eb-settings-toggle:hover, .eb-settings-toggle:focus-visible { border-color: var(--text-1); color: #fff; outline: none; }
.eb-settings-choice.active, .eb-settings-toggle.active { background: var(--text-1); border-color: var(--text-1); color: #000; }
.eb-settings-toggle { justify-self: start; min-width: 4.5em; text-align: center; }

/* Dialogue in passing: a name and a line, bottom left. */
.eb-talk { position: absolute; left: var(--s-6); bottom: var(--s-6); max-width: min(520px, calc(100vw - 2 * var(--s-4)));
  opacity: 0; transition: opacity 0.2s; text-shadow: var(--legible); }
.eb-talk.on { opacity: 1; }
.eb-talk b { display: block; margin-bottom: var(--s-2); font: 400 var(--t-xs)/var(--lh-tight) var(--mono);
  letter-spacing: var(--track-label); text-transform: uppercase; color: var(--text-3); }
.eb-talk p { margin: 0; font: 400 var(--t-md)/var(--lh-body) var(--mono); text-wrap: pretty;
  font-size: calc(var(--t-md) * var(--eb-caption-scale)); }
.eb-answers { margin-top: var(--s-3); display: grid; gap: var(--s-1); pointer-events: auto; }
.eb-answers:empty { display: none; }
.eb-answers button { all: unset; cursor: pointer; display: flex; gap: var(--s-3); align-items: baseline;
  padding: var(--s-2) var(--s-3); border-left: 2px solid transparent;
  font: 400 var(--t-md)/var(--lh-body) var(--mono); color: var(--text-2); transition: background 0.12s, color 0.12s; }
.eb-answers button.sel { color: #fff; background: rgba(255, 255, 255, 0.1); border-left-color: var(--text-1); }
.eb-answers button.used { color: var(--text-3); }
.eb-answers button.used.sel { color: var(--text-2); }
.eb-answers kbd { font: 400 var(--t-xs)/var(--lh-body) var(--mono); color: var(--text-3); min-width: 1ch; }
.eb-choose-hint { display: none; margin-top: var(--s-3); font: 400 var(--t-xs)/var(--lh-body) var(--mono); color: var(--text-3); }

/* Face to face conversations: letterbox, the NPC fills the frame, dialogue on a dark panel at the bottom. */
.eb-bar-top, .eb-bar-bottom { position: absolute; left: 0; right: 0; height: 11vh; background: #000; transition: transform 0.45s ease-out; }
.eb-bar-top { top: 0; transform: translateY(-100%); }
.eb-bar-bottom { bottom: 0; transform: translateY(100%); }
.eb-bar-top.focus, .eb-bar-bottom.focus { transform: none; }
.eb-talk.focus { left: 0; right: 0; bottom: 0; transform: none; width: auto; max-width: none; z-index: 1; text-align: center;
  padding: var(--s-8) max(var(--s-4), calc(50vw - 360px)) var(--s-5); text-shadow: none;
  background: linear-gradient(to top, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.86) 55%, rgba(0,0,0,0) 100%); }
/* While a dialogue line is up, ambient captions move to the top so they never sit on the talk box. */
.eb-ui.talk-on .eb-say { bottom: auto; top: var(--s-4); }
/* In a face to face conversation they sit just under the letterbox bar. While talking, they move to the top. */
.eb-ui.talking .eb-say { bottom: auto; top: 12vh; }
.eb-talk.focus b { margin-bottom: var(--s-3); }
.eb-talk.focus p { max-width: var(--measure); margin: 0 auto; font-size: calc(var(--t-lg) * var(--eb-caption-scale)); line-height: var(--lh-body); text-wrap: balance; }
.eb-talk-hint { display: none; margin-top: var(--s-4); font: 400 var(--t-xs)/var(--lh-body) var(--mono); color: var(--text-3); }
.eb-talk.focus .eb-talk-hint { display: block; }
.eb-talk.focus.choosing .eb-talk-hint { display: none; }
.eb-talk.focus.choosing .eb-choose-hint { display: block; margin-top: var(--s-4); }
/* Skyrim/Oblivion style: the NPC's line on top, your answers in their own list under a rule. Never on top of each other. */
.eb-talk.focus .eb-answers { width: min(600px, 100%); margin: var(--s-5) auto 0; padding-top: var(--s-3); text-align: left;
  border-top: 1px solid var(--line); }

/* Title and intro: pitch black. Vertical rhythm: title, 48, goal, 48, actions, 24, sub. */
.eb-cover { position: absolute; inset: 0; z-index: 10; background: #000; display: grid; place-items: center; text-align: center;
  /* Extra top padding sits the centered block a touch lower than dead centre (shifts down by --s-6). */
  padding: calc(var(--s-5) + var(--s-8)) var(--s-4) var(--s-5); pointer-events: auto; transition: opacity 0.9s; }
.eb-cover.off { opacity: 0; pointer-events: none; }
.eb-title { font: 400 var(--t-display)/var(--lh-tight) var(--mono); letter-spacing: 0.05em; }
.eb-panel { min-height: 7.5em; margin-top: var(--s-7); display: grid; place-items: center; }
.eb-goal { max-width: min(100%, 80ch); display: grid; gap: var(--s-3); }
.eb-goal p { margin: 0; font: 400 clamp(var(--t-sm), 1.5vw, var(--t-md))/var(--lh-body) var(--mono); color: var(--text-1); }
/* Wide screens: every goal line is one straight line. Narrow screens: wrap, balanced. */
@media (min-width: 820px) { .eb-goal p { white-space: nowrap; } }
@media (max-width: 819px) { .eb-goal p { text-wrap: balance; } }

.eb-controls { display: grid; grid-template-columns: auto auto; justify-content: center; column-gap: var(--s-4); row-gap: var(--s-3);
  text-align: left; align-items: center; }
.eb-controls[hidden], .eb-goal[hidden] { display: none; }
.eb-controls kbd { justify-self: end; min-width: 2.4em; padding: var(--s-1) var(--s-2); border: 1px solid #6a6a6a; border-radius: 3px;
  font: 400 var(--t-sm)/var(--lh-tight) var(--mono); color: var(--text-1); text-align: center; }
.eb-controls span { font: 400 var(--t-md)/var(--lh-tight) var(--mono); color: var(--text-2); }
.eb-actions { display: flex; justify-content: center; align-items: center; gap: var(--s-4); margin-top: var(--s-7); }
.eb-actions button { all: unset; cursor: pointer; font: 400 var(--t-sm)/1 var(--mono); letter-spacing: 0.12em; text-transform: uppercase;
  color: var(--text-1); border: 1px solid #6a6a6a; padding: var(--s-4) var(--s-5); }
.eb-actions button:hover, .eb-actions button:focus-visible { background: var(--text-1); color: #000; outline: none; }
.eb-play { border-color: var(--text-1); padding: var(--s-4) var(--s-7); }
/* Save & continue (#215): Continue sits next to Play, a touch quieter. The all: unset on the
   action buttons beats the hidden attribute, so hidden buttons are re-hidden explicitly. */
.eb-actions button[hidden] { display: none; }
.eb-continue { color: var(--text-2); }
/* One-line forget link under the sub line: quiet until hovered. */
.eb-reset-save { all: unset; cursor: pointer; display: block; margin: var(--s-3) auto 0;
  font: 400 var(--t-xs)/var(--lh-body) var(--mono); color: var(--text-3);
  text-decoration: underline; text-underline-offset: 2px; }
.eb-reset-save:hover, .eb-reset-save:focus-visible { color: var(--text-1); }
.eb-reset-save[hidden] { display: none; }
.eb-skins { margin-top: var(--s-5); display: flex; flex-direction: column; align-items: center; gap: var(--s-2); }
.eb-skins-label { font: 400 var(--t-xs)/1 var(--mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--text-3); }
.eb-skins-row { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--s-2); max-width: min(92vw, 480px); }
.eb-skin { all: unset; cursor: pointer; font: 400 var(--t-xs)/1 var(--mono); letter-spacing: 0.1em; text-transform: uppercase;
  color: var(--text-2); border: 1px solid #3f3f3f; padding: 6px 10px; transition: border-color 0.15s, color 0.15s, background 0.15s; }
.eb-skin:hover:not(.locked), .eb-skin:focus-visible:not(.locked) { border-color: var(--text-1); color: var(--text-1); outline: none; }
.eb-skin.active { background: var(--text-1); color: #000; border-color: var(--text-1); }
.eb-skin.locked { opacity: 0.35; cursor: default; border-style: dashed; }
.eb-skin.locked:focus-visible { opacity: 0.6; outline: 1px solid #555; }
.eb-skins-hint { min-height: 1.2em; font: 400 var(--t-xs)/1.2 var(--mono); color: var(--text-3); }
.eb-sub { margin-top: var(--s-5); font: 400 var(--t-xs)/var(--lh-body) var(--mono); color: var(--text-3); }
/* #314: one-time iPhone install hint on the title screen. */
.eb-install-hint { margin-top: var(--s-3); max-width: min(46ch, 84vw); font: 400 var(--t-xs)/1.45 var(--mono);
  color: var(--text-2); text-wrap: balance; }
.eb-intro { font: 400 clamp(var(--t-md), 2.2vw, var(--t-xl))/1.6 var(--mono); color: var(--text-2); max-width: min(var(--measure), 80vw);
  text-wrap: balance; transition: opacity 0.25s; position: relative; }
.eb-swirl { position: absolute; inset: 0; width: 100%; height: 100%; }
.eb-skip { position: absolute; bottom: var(--s-5); right: var(--s-5); font: 400 var(--t-xs) var(--mono); color: var(--text-3); }

/* Clues. */
.eb-stamp { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); text-align: center; opacity: 0; transition: opacity 0.4s;
  text-shadow: var(--legible); }
.eb-stamp.on { opacity: 1; }
.eb-stamp b { font: 400 var(--t-xs) var(--mono); letter-spacing: 0.25em; color: var(--text-3); }
.eb-stamp-num { margin-top: var(--s-2); font: 400 96px/1 var(--mono); }

/* Security: the screen edges go red while a torch is on you. No text. */
.eb-seen { position: absolute; inset: 0; opacity: 0; transition: opacity 0.15s; box-shadow: inset 0 0 140px 30px rgba(255, 42, 26, 0.55); }

/* Full-screen story cards sit above the help box (z 3) and captions (z 4). */
.eb-van { position: absolute; inset: 0; z-index: 6; background: #000; display: grid; place-items: center; text-align: center; opacity: 0; transition: opacity 0.35s; }
.eb-van.on { opacity: 1; }
.eb-van h2 { margin: 0 0 var(--s-3); font: 400 var(--t-xl)/var(--lh-tight) var(--mono); letter-spacing: 0.15em; }
.eb-van p { margin: var(--s-1); font: 400 var(--t-md)/var(--lh-body) var(--mono); color: var(--text-2); }

.eb-selfie { position: absolute; inset: 0; background: #fff; opacity: 0; }
.eb-selfie.on { opacity: 0.95; }
/* Sits above the help box (z 3, earlier in DOM) while keeping blackout wake-up captions (z 4) readable. */
.eb-fade { position: absolute; inset: 0; z-index: 3; background: #000; opacity: 0; transition: opacity 0.6s; }
.eb-fade.on { opacity: 1; }

/* Endings. Rhythm: title, 24, text, 32, retry. */
.eb-end { position: absolute; inset: 0; z-index: 10; background: rgba(0,0,0,0.94); display: grid; place-items: center; text-align: center;
  padding: var(--s-5) var(--s-4); opacity: 0; transition: opacity 1.4s; pointer-events: none; }
.eb-end.on { opacity: 1; pointer-events: auto; }
.eb-end h1 { margin: 0; font: 400 clamp(36px, 7vw, 72px)/var(--lh-tight) var(--mono); letter-spacing: 0.06em; }
.eb-end p { max-width: min(var(--measure), 100%); margin: var(--s-5) auto 0; font: 400 var(--t-md)/var(--lh-body) var(--mono); color: var(--text-2);
  text-wrap: balance; }
.eb-retry { margin-top: var(--s-6); font: 400 var(--t-sm) var(--mono); color: var(--text-1); cursor: pointer; pointer-events: auto; }

/* Interactive targets for touch tapping. */
.eb-help-head, .eb-help-tab { pointer-events: auto; cursor: pointer; }
.eb-talk.focus { pointer-events: auto; }

/* Touch controls for phones in landscape: frosted glass matching the help box. */
.eb-ui.touch .eb-prompt, .eb-ui.touch .eb-view-hint { display: none; }
.eb-touch { position: fixed; inset: 0; z-index: 5; pointer-events: none;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.eb-touch.off { display: none; }
.eb-ui.talking .eb-stick, .eb-ui.talking .eb-pad, .eb-ui.talking .eb-top-tools { display: none; }
/* #313: .eb-tpill { all: unset } would otherwise reset these at equal specificity, so the Leave
   pill needs the higher-specificity .eb-tpill.eb-leave selector to stay hidden outside conversations. */
.eb-tpill.eb-leave { display: none; position: absolute; top: max(var(--s-3), env(safe-area-inset-top));
  right: max(var(--s-4), env(safe-area-inset-right)); pointer-events: auto; }
.eb-ui.talking .eb-tpill.eb-leave { display: inline-flex; }

.eb-stick { position: absolute; left: max(var(--s-5), env(safe-area-inset-left));
  bottom: max(var(--s-4), env(safe-area-inset-bottom));
  width: 112px; height: 112px; border-radius: 50%; pointer-events: auto; touch-action: none;
  display: grid; place-items: center;
  background: rgba(20, 20, 24, 0.36); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2); }
.eb-stick.active { border-color: rgba(255, 255, 255, 0.38); }
.eb-stick-knob { width: 44px; height: 44px; border-radius: 50%; pointer-events: none;
  background: rgba(236, 236, 236, 0.22); border: 1px solid rgba(236, 236, 236, 0.55); }

.eb-pad { position: absolute; right: max(var(--s-5), env(safe-area-inset-right));
  bottom: max(var(--s-4), env(safe-area-inset-bottom));
  display: flex; align-items: flex-end; gap: var(--s-2); pointer-events: none; }
.eb-tbtn { all: unset; box-sizing: border-box; pointer-events: auto; touch-action: none; cursor: pointer;
  width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; text-align: center;
  background: rgba(20, 20, 24, 0.42); border: 1px solid rgba(255, 255, 255, 0.18);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2);
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible);
  transition: transform 0.08s, border-color 0.15s, background 0.15s, color 0.15s; }
.eb-tbtn.primary { width: 68px; height: 68px; color: var(--text-1); border-color: rgba(255, 255, 255, 0.32); }
.eb-tbtn.hot { border-color: var(--text-1); background: rgba(236, 236, 236, 0.18); color: #fff; }
.eb-tbtn.down { transform: scale(0.92); background: rgba(236, 236, 236, 0.24); color: #fff; }

.eb-top-tools { position: absolute; top: max(var(--s-3), env(safe-area-inset-top));
  right: calc(max(var(--s-4), env(safe-area-inset-right)) + 42px); display: flex; gap: var(--s-2); pointer-events: none; }
.eb-tpill { all: unset; box-sizing: border-box; pointer-events: auto; touch-action: none; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  padding: var(--s-2) var(--s-3); border-radius: 6px;
  background: rgba(20, 20, 24, 0.42); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2);
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible); }
.eb-tpill.active, .eb-tpill.down { border-color: var(--text-1); color: #fff; background: rgba(236, 236, 236, 0.18); }

/* #313: the single ⋯ menu button on touch, same 34 px glass as the M map button, with a dropdown list. */
.eb-menu-btn { all: unset; box-sizing: border-box; pointer-events: auto; cursor: pointer; touch-action: none;
  width: 34px; height: 34px; border-radius: 6px; display: grid; place-items: center;
  background: rgba(20, 20, 24, 0.42); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2);
  font: 400 var(--t-xs)/1 var(--mono); color: var(--text-2); text-shadow: var(--legible);
  opacity: 0.65; transition: opacity 0.2s, border-color 0.2s, color 0.2s, background 0.2s; }
.eb-menu-btn:hover, .eb-menu-btn.active { opacity: 1; border-color: var(--text-1); color: #fff; background: rgba(236, 236, 236, 0.16); }
.eb-menu { display: none; position: absolute; top: calc(100% + 6px); right: 0; z-index: 7;
  flex-direction: column; gap: 2px; padding: 4px; border-radius: 8px; pointer-events: auto;
  background: rgba(20, 20, 24, 0.72); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(12px) saturate(1.2); backdrop-filter: blur(12px) saturate(1.2); }
.eb-menu.open { display: flex; }
.eb-menu-item { all: unset; box-sizing: border-box; pointer-events: auto; cursor: pointer; touch-action: none;
  padding: 9px 12px; min-height: 44px; border-radius: 6px; white-space: nowrap;
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible); }
.eb-menu-item:hover, .eb-menu-item.active { color: #fff; background: rgba(236, 236, 236, 0.16); }
html.eb-muted .eb-menu-item.sound { text-decoration: line-through; opacity: 0.6; }

/* #313: short landscape phones — smaller controls, every tap target still at least 44 px. */
@media (max-height: 500px) {
  .eb-stick { width: 96px; height: 96px; }
  .eb-stick-knob { width: 40px; height: 40px; }
  .eb-tbtn { width: 46px; height: 46px; }
  .eb-tbtn.primary { width: 58px; height: 58px; }
  .eb-ui.touch .eb-help { width: 200px; }
}

/* Discreet GTA-style radar minimap toggled by a single "M" button in the top-right corner. */
.eb-map { position: absolute; top: max(var(--s-3), env(safe-area-inset-top));
  right: max(var(--s-4), env(safe-area-inset-right)); z-index: 6;
  display: flex; flex-direction: column; align-items: flex-end; gap: var(--s-2); pointer-events: none; }
.eb-map.off, .eb-ui.talking .eb-map { display: none; }
.eb-map-btns { display: flex; gap: var(--s-2); align-items: center; }
/* M (map) and N (mute) share the same frosted-glass keycap style. */
.eb-map-btn, .eb-mute-btn { all: unset; box-sizing: border-box; pointer-events: auto; cursor: pointer; touch-action: none;
  width: 34px; height: 34px; border-radius: 6px; display: grid; place-items: center;
  background: rgba(20, 20, 24, 0.42); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2);
  font: 400 var(--t-xs)/1 var(--mono); color: var(--text-2); text-shadow: var(--legible);
  opacity: 0.65; transition: opacity 0.2s, border-color 0.2s, color 0.2s, background 0.2s; }
.eb-map-btn:hover, .eb-map-btn.active, .eb-mute-btn:hover { opacity: 1; border-color: var(--text-1); color: #fff; background: rgba(236, 236, 236, 0.16); }
/* Muted: the N dims and gets a strike. The audio KeyN handler sets html.eb-muted, so the pill and the sound never disagree. */
html.eb-muted .eb-mute-btn { opacity: 0.9; color: var(--text-3); border-color: var(--line);
  background: rgba(20, 20, 24, 0.42); text-decoration: line-through; }
/* Touch devices already carry the mobile mute pill in .eb-top-tools: no desktop N button there. */
.eb-ui.touch .eb-mute-btn { display: none; }
@media (hover: none) and (pointer: coarse) { .eb-mute-btn { display: none; } }

/* HUD widget (#230): the life bar of horse heads plus the trippy bar. It is the first item in
   the .eb-map-btns row, so it sits directly left of the N and M buttons with the same glass and
   the same 34 px height. Hidden with .eb-map on the title, the intro, talks and the endings. */
:root { --eb-head-s: 18px; --eb-hud-w: calc(var(--eb-head-s) * 3 + var(--s-1) * 2 + var(--s-2) * 2); }
.eb-hud { display: flex; flex-direction: column; justify-content: center; gap: var(--s-1);
  width: var(--eb-hud-w); height: 34px; padding: var(--s-1) var(--s-2); border-radius: 6px;
  background: rgba(20, 20, 24, 0.42); border: 1px solid rgba(255, 255, 255, 0.16);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2); }
.eb-hud-heads { display: flex; gap: var(--s-1); align-items: center; height: var(--eb-head-s); }
.eb-head { width: var(--eb-head-s); height: var(--eb-head-s); fill: currentColor; color: var(--text-1);
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.8)); }
/* A lost head goes hollow and dim (the shake class plays first, the lost class lands after it). */
.eb-head.lost { fill: none; stroke: var(--text-3); stroke-width: 1.5; opacity: 0.55; }
.eb-head.shake { animation: eb-head-shake 0.45s ease-in-out; }
.eb-head.pop { animation: eb-head-pop 0.4s ease-out; }
@keyframes eb-head-shake {
  0%, 100% { transform: translateX(0) rotate(0deg); }
  20% { transform: translateX(-2.5px) rotate(-8deg); }
  40% { transform: translateX(2.5px) rotate(7deg); }
  60% { transform: translateX(-2px) rotate(-5deg); }
  80% { transform: translateX(1.5px) rotate(3deg); }
}
@keyframes eb-head-pop {
  0% { transform: scale(0.6); }
  55% { transform: scale(1.45); }
  100% { transform: scale(1); }
}
/* Trippy bar: a thin track under the heads, the fill rides state.trip / TRIP_MAX. */
.eb-hud-trip { position: relative; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.14); }
.eb-hud-trip-fill { height: 100%; width: 10%; border-radius: 2px;
  background: linear-gradient(90deg, #67e8f9, #a78bfa, #f472b6, #fbbf24);
  animation: eb-hue var(--eb-hdur, 6s) linear infinite, eb-wobble var(--eb-wdur, 1.5s) ease-in-out infinite; }
@keyframes eb-hue { to { filter: hue-rotate(360deg); } }
/* --eb-wob is set from the trip level on .eb-hud: the fill wobbles more the higher the trip. */
@keyframes eb-wobble {
  0%, 100% { transform: translateY(0) scaleY(1); }
  50% { transform: translateY(calc(var(--eb-wob, 0) * 1.5px)) scaleY(calc(1 + var(--eb-wob, 0) * 0.9)); }
}
/* Club Mate flashes the bar cool cyan, a hoof bag flashes it hot magenta/amber. */
.eb-hud-trip.cool { animation: eb-flash-cool 0.8s ease-out; }
.eb-hud-trip.hot { animation: eb-flash-hot 0.8s ease-out; }
@keyframes eb-flash-cool {
  0% { box-shadow: 0 0 12px 3px rgba(103, 232, 249, 0.95); background: rgba(103, 232, 249, 0.55); }
  100% { box-shadow: 0 0 0 0 rgba(103, 232, 249, 0); }
}
@keyframes eb-flash-hot {
  0% { box-shadow: 0 0 12px 3px rgba(244, 114, 182, 0.95); background: rgba(251, 191, 36, 0.55); }
  100% { box-shadow: 0 0 0 0 rgba(244, 114, 182, 0); }
}
/* Above 85 the whole widget pulses. */
.eb-hud.high { border-color: rgba(244, 114, 182, 0.65); animation: eb-hud-pulse 0.9s ease-in-out infinite; }
@keyframes eb-hud-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(244, 114, 182, 0); }
  50% { box-shadow: 0 0 14px 2px rgba(244, 114, 182, 0.55); }
}
/* Van card: the horse heads left, as icons under the animal control line. */
.eb-van-heads { display: flex; gap: var(--s-2); justify-content: center; margin-top: var(--s-3); }
.eb-van-heads .eb-head { width: 26px; height: 26px; }
/* Touch: the top-tools pills sit left of the whole corner row, HUD included (N is hidden there). */
.eb-ui.touch .eb-top-tools { right: calc(max(var(--s-4), env(safe-area-inset-right)) + 34px + var(--s-2) + var(--eb-hud-w) + var(--s-2)); }
/* While captions sit at the top they clear the help box on the left and the HUD + N/M row on the right. */
@media (min-width: 900px) {
  .eb-ui.talk-on .eb-say, .eb-ui.talking .eb-say { max-width: min(var(--measure), calc(100vw - 540px)); }
}

.eb-map-panel { display: none; width: 156px; border-radius: 8px; overflow: hidden;
  background: rgba(12, 14, 18, 0.58); border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45);
  -webkit-backdrop-filter: blur(10px) saturate(1.2); backdrop-filter: blur(10px) saturate(1.2); }
.eb-map.open .eb-map-panel { display: flex; flex-direction: column; }
.eb-map-view { position: relative; }
.eb-map-canvas { display: block; width: 156px; height: 156px; }
.eb-map-badge { position: absolute; left: var(--s-2); bottom: var(--s-1);
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-3); text-shadow: var(--legible);
  letter-spacing: 0.08em; pointer-events: none; }
/* Legend strip at the bottom of the open panel: the dot colours in words, matching the canvas. */
.eb-map-legend { display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
  gap: var(--s-1) var(--s-2); padding: var(--s-1) var(--s-2); border-top: 1px solid rgba(255, 255, 255, 0.08);
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-3); letter-spacing: 0.06em; }
.eb-map-key { display: inline-flex; align-items: center; gap: var(--s-1); }
.eb-map-dot { width: 6px; height: 6px; border-radius: 50%; }
.eb-map-dot.mem { background: rgba(126, 232, 255, 0.9); }
.eb-map-dot.npc { background: rgba(255, 206, 128, 0.9); }
.eb-map-dot.exit { background: #3ef580; border-radius: 1px; }

/* Short landscape viewports (phones turned sideways): keep the middle of the screen completely clear for the 3D club. */
@media (max-height: 500px) {
  .eb-cover { overflow-y: auto; padding: var(--s-2) max(var(--s-4), env(safe-area-inset-right)) var(--s-2) max(var(--s-4), env(safe-area-inset-left)); }
  .eb-title { font-size: clamp(28px, 6vw, 48px); }
  .eb-panel { min-height: 0; margin-top: var(--s-3); }
  .eb-goal { gap: var(--s-1); }
  .eb-goal p { font-size: var(--t-sm); }
  .eb-controls { row-gap: var(--s-1); }
  .eb-controls span { font-size: var(--t-sm); }
  .eb-actions { margin-top: var(--s-3); gap: var(--s-3); }
  .eb-actions button { padding: var(--s-3) var(--s-5); }
  .eb-play { padding: var(--s-3) var(--s-6); }
  .eb-skins { margin-top: var(--s-2); gap: var(--s-1); }
  .eb-skin { padding: 4px 8px; }
  .eb-sub { margin-top: var(--s-2); }
  .eb-intro { font-size: var(--t-sm); max-width: 48ch; }
  .eb-help { left: max(var(--s-3), env(safe-area-inset-left)); top: max(var(--s-3), env(safe-area-inset-top)); width: 248px; }
  .eb-help-panel { padding: var(--s-2); }
  /* #324: the settings card stays inside short landscape phones and scrolls if needed. */
  .eb-settings { padding: var(--s-3); }
  .eb-settings-panel { padding: var(--s-3); }
  .eb-map-panel { width: 120px; }
  .eb-map-canvas { width: 120px; height: 120px; }
  /* HUD widget stays compact next to the touch controls: smaller heads, thinner bar. The
     corner row and the touch pills all key off --eb-head-s via --eb-hud-w, so they follow. */
  :root { --eb-head-s: 14px; }
  .eb-hud { height: auto; }
  .eb-hud-trip { height: 3px; }
  /* Captions sit tucked at the top centre instead of the middle of the screen. */
  .eb-say { top: max(var(--s-2), env(safe-area-inset-top)); bottom: auto;
    max-width: min(44ch, calc(100vw - 260px)); padding: var(--s-1) var(--s-3);
    font-size: calc(var(--t-xs) * var(--eb-caption-scale)); line-height: 1.35; }
  /* Passing NPC one-liners sit neatly at bottom-centre between stick and buttons, never blocking the horse. */
  .eb-talk:not(.focus) { left: 50%; right: auto; bottom: max(var(--s-3), env(safe-area-inset-bottom));
    transform: translateX(-50%); max-width: min(42ch, calc(100vw - 290px));
    padding: var(--s-1) var(--s-3); background: var(--scrim); border-radius: 4px; text-align: center; }
  .eb-talk:not(.focus) b { margin-bottom: var(--s-1); }
  .eb-talk:not(.focus) p { font-size: calc(var(--t-xs) * var(--eb-caption-scale)); line-height: 1.35; }
  .eb-bar-top, .eb-bar-bottom { height: 6vh; }
  .eb-talk.focus { padding: var(--s-5) max(var(--s-4), env(safe-area-inset-right)) var(--s-3) max(var(--s-4), env(safe-area-inset-left)); }
  .eb-talk.focus p { font-size: var(--t-md); }
  .eb-talk.focus .eb-answers { margin-top: var(--s-3); padding-top: var(--s-2); }
  .eb-answers button { padding: var(--s-1) var(--s-2); font-size: var(--t-sm); }
  .eb-talk-hint, .eb-talk.focus.choosing .eb-choose-hint { margin-top: var(--s-2); }
  .eb-end { padding: var(--s-3) var(--s-4); overflow-y: auto; }
  .eb-end h1 { font-size: clamp(28px, 6vw, 44px); }
  .eb-end p { margin-top: var(--s-3); font-size: var(--t-sm); }
  .eb-retry { margin-top: var(--s-3); }
}
@media (max-height: 500px) and (min-width: 600px) {
  .eb-controls { grid-template-columns: auto auto auto auto; column-gap: var(--s-3); row-gap: var(--s-1); }
}

/* Speedrun timer line on the end card (#246). */
.eb-speedrun { margin-top: var(--s-5); font: 400 var(--t-sm)/var(--lh-body) var(--mono); color: var(--text-2); text-shadow: var(--legible); }

/* #328: achievement badges under the speedrun line on the end card. Up to three pills, wrap on phones. */
.eb-badges { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--s-2); margin-top: var(--s-4); }
.eb-badge { display: inline-flex; align-items: center; gap: var(--s-2); padding: var(--s-1) var(--s-3);
  border: 1px solid var(--line); border-radius: 999px;
  font: 400 var(--t-xs)/var(--lh-tight) var(--mono); color: var(--text-2); text-shadow: var(--legible); }
.eb-badge-new { font-style: normal; color: var(--text-1); letter-spacing: 0.12em; text-transform: uppercase;
  border-left: 1px solid var(--line); padding-left: var(--s-2); }
`;
