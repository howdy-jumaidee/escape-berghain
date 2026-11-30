// Guide nudges (issue #227): per-step stuck timer that dispatches a nearby regular to point the way.
// Owned by src/game/. Emits `guide:nudge` on the bus; src/npc/ handles walking the regular over.
import { bus, state, MEMORIES, MEMORY_ORDER, type FragmentId } from '../contracts';
import darkroomJson from '../../levels/darkroom.json';

/** Step 1 (glasses): quick first nudge so new players get an early win. */
const STEP_1_FIRST_MS = 60_000;
/** Every other step (memories 2..5 and back exit): let the player explore before nudging. */
const OTHER_FIRST_MS = 90_000;
/** Second nudge on the same step if still stuck; never a third. */
const SECOND_NUDGE_MS = 120_000;
const MAX_NUDGES_PER_STEP = 2;
/** Quiet windows: never interrupt right after a memory find or too soon after another forced talk. */
const FIND_QUIET_MS = 20_000;
const FORCED_COOLDOWN_MS = 45_000;
/** If a guide:nudge gets no npc:focus confirmation within 15 s (refused / stuck / no regular), retry without counting it. */
const NUDGE_CONFIRM_MS = 15_000;
/** Darkroom footprint from levels/darkroom.json. The maze sits under the dance floor. */
const maze = darkroomJson as unknown as { originX: number; originZ: number; tile: number; grid: string[] };
const DARK_MIN_X = maze.originX;
const DARK_MAX_X = maze.originX + maze.grid[0].length * maze.tile;
const DARK_MIN_Z = maze.originZ;
const DARK_MAX_Z = maze.originZ + maze.grid.length * maze.tile;
const TICK_MS = 1000;

function currentStep(): FragmentId | 'exit' {
  if (state.finale || state.fragments.length >= MEMORIES) return 'exit';
  for (const id of MEMORY_ORDER) {
    if (!state.fragments.includes(id)) return id;
  }
  return 'exit';
}

export function startGuide(): void {
  let step: FragmentId | 'exit' = currentStep();
  let stepElapsedMs = 0;
  let nudgesForStep = 0;
  let lastNudgeAt = -1e9;
  let lastFindAt = -1e9;
  let lastForcedAt = -1e9;
  let pendingNudge: { step: FragmentId | 'exit'; emittedAt: number } | null = null;
  let seenAmount = 0;
  let inDarkroom = false;
  let lastTick = performance.now();

  const resetStep = (next: FragmentId | 'exit') => {
    step = next;
    stepElapsedMs = 0;
    nudgesForStep = 0;
    lastNudgeAt = -1e9;
    pendingNudge = null;
  };

  const resetForRun = () => {
    resetStep(currentStep());
    lastFindAt = -1e9;
    lastForcedAt = -1e9;
    seenAmount = 0;
    inDarkroom = false;
    lastTick = performance.now();
  };

  bus.on('game:start', resetForRun);
  bus.on('intro:land', () => {
    resetStep(currentStep());
    lastTick = performance.now();
  });
  bus.on('fragment:found', () => {
    lastFindAt = performance.now();
    const next = currentStep();
    if (next !== step) resetStep(next);
  });
  bus.on('game:finale', () => resetStep('exit'));
  bus.on('player:caught', () => {
    pendingNudge = null;
  });
  bus.on('trip:max', () => {
    pendingNudge = null;
  });
  bus.on('player:seen', ({ amount }) => {
    seenAmount = amount;
  });
  bus.on('player:moved', ({ x, z }) => {
    inDarkroom = state.floor === 0 && x >= DARK_MIN_X && x <= DARK_MAX_X && z >= DARK_MIN_Z && z <= DARK_MAX_Z;
  });
  // Any focused conversation counts against the 45 s global forced-conversation budget,
  // and confirms a pending guide nudge so refused/timed-out nudges are never wasted.
  bus.on('npc:focus', () => {
    const now = performance.now();
    lastForcedAt = now;
    if (pendingNudge && pendingNudge.step === step && now - pendingNudge.emittedAt <= NUDGE_CONFIRM_MS) {
      nudgesForStep++;
      lastNudgeAt = now;
      pendingNudge = null;
    }
  });

  window.setInterval(() => {
    const now = performance.now();
    const dtMs = Math.min(1500, Math.max(0, now - lastTick));
    lastTick = now;

    const next = currentStep();
    if (next !== step) resetStep(next);

    if (!state.started || state.ending || state.inputLocked) return;
    stepElapsedMs += dtMs;

    if (pendingNudge) {
      if (now - pendingNudge.emittedAt < NUDGE_CONFIRM_MS) return;
      // No npc:focus within 15 s (no regular in zone or walker gave up): clear and allow a retry.
      pendingNudge = null;
    }

    if (nudgesForStep >= MAX_NUDGES_PER_STEP) return;
    // Memory 1 sits upstairs on the dance floor since #332, so nudges work on any floor (#335).
    // Never nudge inside the darkroom maze, though: the walker is 2D and would clip through walls.
    if (inDarkroom || seenAmount > 0) return;
    if (now - lastFindAt < FIND_QUIET_MS) return;
    if (now - lastForcedAt < FORCED_COOLDOWN_MS) return;

    if (nudgesForStep === 0) {
      const firstAfter = step === 1 ? STEP_1_FIRST_MS : OTHER_FIRST_MS;
      if (stepElapsedMs < firstAfter) return;
    } else {
      if (now - lastNudgeAt < SECOND_NUDGE_MS) return;
    }

    pendingNudge = { step, emittedAt: now };
    bus.emit('guide:nudge', { step });
  }, TICK_MS);
}
