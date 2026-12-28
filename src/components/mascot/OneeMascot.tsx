import { createAvatar, type AvatarHandle } from '@bible-strong/avatar-react';
import { type GestureName } from '@bible-strong/avatar-core';
import { XIcon } from 'lucide-react';
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import oneeCharacter from '@/assets/onee.avatar.json';
import { cn } from '@/lib/utils';

const Onee = createAvatar(oneeCharacter);

const POSITION_STORAGE_KEY = 'rasava_onee_position_v1';
const WIDGET_SIZE = 112; // matches size-28 button
const MIN_MARGIN = 8;
const DRAG_THRESHOLD_PX = 5;

const POKE_CYCLE: Array<{ gesture: GestureName; state: string; note: string }> = [
  { gesture: 'bounce', state: 'happy', note: 'Ready to help!' },
  { gesture: 'nod', state: 'proud', note: 'Looking sharp today.' },
  { gesture: 'spin', state: 'excited', note: 'Whoa, dizzy!' },
  { gesture: 'bounce', state: 'laughing', note: 'Hehe, that tickles!' },
  { gesture: 'nod', state: 'curious', note: 'Checking things out…' },
  { gesture: 'spin', state: 'celebrate', note: 'Woohoo!' },
];

const INFLATION_STEPS = [
  { scale: 1, state: null, note: null },
  { scale: 1.08, state: 'happy', note: 'Ooh, click again!' },
  { scale: 1.18, state: 'happy', note: 'Teehee!' },
  { scale: 1.3, state: 'curious', note: 'Getting puffier…' },
  { scale: 1.44, state: 'curious', note: 'Still going?' },
  { scale: 1.6, state: 'surprised', note: 'Whoa… getting bigger!' },
  { scale: 1.78, state: 'surprised', note: 'Okay, pretty big now…' },
  { scale: 1.98, state: 'surprised', note: 'Getting kinda tight!' },
  { scale: 2.2, state: 'surprised', note: 'Wait—stop pumping!' },
  { scale: 2.45, state: 'scared', note: 'Seriously?!' },
  { scale: 2.72, state: 'scared', note: 'Too much air!!' },
  { scale: 3.02, state: 'scared', note: 'I can feel the seams!' },
  { scale: 3.35, state: 'scared', note: 'NO SERIOUSLY—' },
  { scale: 3.7, state: 'scared', note: 'ONE MORE??' },
  { scale: 4.1, state: 'scared', note: 'I’M GONNA POP!!' },
] as const;

const POP_CLICKS = INFLATION_STEPS.length; // 15th rapid click triggers the burst
const RAPID_WINDOW_MS = 2_200;
const DEFLATE_DELAY_MS = 2_600;
const REBIRTH_DELAY_MS = 2_100;
const SLEEP_AFTER_MS = 90_000;
const REACTION_RESET_MS = 3_000;

const BURST_COLORS = [
  '#538fe4',
  '#3b82f6',
  '#2563eb',
  '#60a5fa',
  '#93c5fd',
  '#bfdbfe',
  '#1d4ed8',
  '#38bdf8',
  '#dbeafe',
];

const REBIRTH_NOTES = ['Phew! Back again!', 'Boing! Missed me?', 'Fresh balloon!'];

interface Point {
  x: number;
  y: number;
}

interface BurstPiece {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  size: number;
  color: string;
  shape: 'dot' | 'pill' | 'shard';
  delay: number;
  duration: number;
}

function clampPosition(x: number, y: number, w = WIDGET_SIZE, h = WIDGET_SIZE): Point {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  return {
    x: Math.max(MIN_MARGIN, Math.min(vw - w - MIN_MARGIN, x)),
    y: Math.max(MIN_MARGIN, Math.min(vh - h - MIN_MARGIN, y)),
  };
}

function loadSavedPosition(): Point | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Point>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number' && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      return clampPosition(parsed.x, parsed.y);
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function savePosition(pos: Point) {
  try {
    localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }));
  } catch {
    // ignore storage errors
  }
}

function makeBurstPieces(seed: number): BurstPiece[] {
  let state = (seed * 7919 + 104729) % 2147483647;
  const rand = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };

  const count = 36;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const maxReach = Math.hypot(vw, vh) * 0.78;

  return Array.from({ length: count }, (_, i) => {
    // Full 360° burst so it looks great wherever Onee was dragged!
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const dist = (0.22 + rand() * 0.78) * maxReach;
    const shapes: Array<'dot' | 'pill' | 'shard'> = ['dot', 'pill', 'shard'];
    return {
      id: i,
      tx: Math.cos(angle) * dist,
      ty: Math.sin(angle) * dist,
      rot: Math.round((rand() - 0.5) * 900),
      size: Math.round(10 + rand() * 22),
      color: BURST_COLORS[Math.floor(rand() * BURST_COLORS.length)]!,
      shape: shapes[i % shapes.length]!,
      delay: Math.round(rand() * 70),
      duration: Math.round(680 + rand() * 480),
    };
  });
}

export interface OneeMascotProps {
  /** Base state driven by app context (e.g., idle, alerting, curious, happy). */
  state?: string;
  /** Optional contextual short message shown on hover or click. */
  statusHint?: string | null;
  /** Shows a subtle colored dot when attention is needed (e.g., license expiring). */
  attention?: boolean;
  /** Current route key so Onee briefly reacts when navigating between pages. */
  routeKey?: string;
  className?: string;
}

export function OneeMascot({
  state = 'idle',
  statusHint = null,
  attention = false,
  routeKey,
  className,
}: OneeMascotProps) {
  const avatarRef = useRef<AvatarHandle>(null);
  const reactionTimerRef = useRef<number | null>(null);
  const deflateTimerRef = useRef<number | null>(null);
  const rebirthTimerRef = useRef<number | null>(null);
  const burstClearTimerRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const lastClickAtRef = useRef(0);
  const pokeIndexRef = useRef(0);
  const popCountRef = useRef(0);
  const prevRouteRef = useRef<string | undefined>(routeKey);

  // Drag tracking refs (no re-renders during drag threshold check)
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const [position, setPosition] = useState<Point | null>(() => loadSavedPosition());
  const [dragging, setDragging] = useState(false);

  const [minimized, setMinimized] = useState(false);
  const [overrideState, setOverrideState] = useState<string | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [asleep, setAsleep] = useState(false);
  const [reportedState, setReportedState] = useState<string | null>(null);

  const [inflationLevel, setInflationLevel] = useState(0);
  const [phase, setPhase] = useState<'normal' | 'popped' | 'reinflating'>('normal');
  const [burstKey, setBurstKey] = useState(0);
  const [burstOrigin, setBurstOrigin] = useState<Point>({ x: 1200, y: 740 });

  const burstPieces = useMemo(
    () => (burstKey > 0 ? makeBurstPieces(burstKey) : []),
    [burstKey],
  );

  const clearTimer = (ref: { current: number | null }) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const triggerReaction = (
    nextState: string,
    gesture: GestureName,
    message?: string,
    durationMs = REACTION_RESET_MS,
  ) => {
    clearTimer(reactionTimerRef);
    setAsleep(false);
    setOverrideState(nextState);
    if (message) setBubble(message);
    avatarRef.current?.poke(gesture);
    reactionTimerRef.current = window.setTimeout(() => {
      setOverrideState(null);
      setBubble(null);
      reactionTimerRef.current = null;
    }, durationMs);
  };

  // Re-clamp saved position whenever the viewport resizes so Onee never gets stuck off-screen.
  useEffect(() => {
    const onResize = () => {
      setPosition((prev) => (prev ? clampPosition(prev.x, prev.y) : prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Wake up on user activity; gently nod off after 90s of stillness when idle.
  useEffect(() => {
    const resetSleepTimer = () => {
      clearTimer(sleepTimerRef);
      setAsleep(false);
      sleepTimerRef.current = window.setTimeout(() => {
        if (state === 'idle' && !attention && inflationLevel === 0 && phase === 'normal' && !dragging) {
          setAsleep(true);
        }
      }, SLEEP_AFTER_MS);
    };

    resetSleepTimer();
    window.addEventListener('pointermove', resetSleepTimer, { passive: true });
    window.addEventListener('keydown', resetSleepTimer, { passive: true });
    return () => {
      clearTimer(sleepTimerRef);
      window.removeEventListener('pointermove', resetSleepTimer);
      window.removeEventListener('keydown', resetSleepTimer);
    };
  }, [state, attention, inflationLevel, phase, dragging]);

  // Brief curious nod when navigating to a new page.
  useEffect(() => {
    if (
      prevRouteRef.current !== undefined &&
      prevRouteRef.current !== routeKey &&
      !minimized &&
      phase === 'normal' &&
      inflationLevel === 0 &&
      !dragging
    ) {
      triggerReaction('curious', 'nod', undefined, 1_800);
    }
    prevRouteRef.current = routeKey;
    return () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  useEffect(
    () => () => {
      clearTimer(reactionTimerRef);
      clearTimer(deflateTimerRef);
      clearTimer(rebirthTimerRef);
      clearTimer(burstClearTimerRef);
      clearTimer(sleepTimerRef);
    },
    [],
  );

  function triggerBalloonBurst() {
    clearTimer(reactionTimerRef);
    clearTimer(deflateTimerRef);
    clearTimer(rebirthTimerRef);
    clearTimer(burstClearTimerRef);

    // Burst outward from Onee's actual current center on screen.
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setBurstOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    }

    popCountRef.current += 1;
    setInflationLevel(0);
    setOverrideState(null);
    setBubble(null);
    setPhase('popped');
    setBurstKey((k) => k + 1);

    burstClearTimerRef.current = window.setTimeout(() => {
      setBurstKey(0);
      burstClearTimerRef.current = null;
    }, 1_400);

    rebirthTimerRef.current = window.setTimeout(() => {
      const msg = REBIRTH_NOTES[(popCountRef.current - 1) % REBIRTH_NOTES.length]!;
      setPhase('reinflating');
      setOverrideState('waking');
      setBubble(msg);
      rebirthTimerRef.current = window.setTimeout(() => {
        setPhase('normal');
        avatarRef.current?.poke('bounce');
        rebirthTimerRef.current = null;
      }, 680);
      reactionTimerRef.current = window.setTimeout(() => {
        setOverrideState(null);
        setBubble(null);
        reactionTimerRef.current = null;
      }, 2_900);
    }, REBIRTH_DELAY_MS);
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0 || phase !== 'normal') return;
    const rect = containerRef.current?.getBoundingClientRect();
    const originX = position?.x ?? (rect ? rect.left : window.innerWidth - WIDGET_SIZE - 16);
    const originY = position?.y ?? (rect ? rect.top : window.innerHeight - WIDGET_SIZE - 12);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX,
      originY,
      moved: false,
    };
    suppressClickRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

    if (!drag.moved) {
      drag.moved = true;
      suppressClickRef.current = true;
      setDragging(true);
      setAsleep(false);
    }

    const next = clampPosition(drag.originX + dx, drag.originY + dy);
    setPosition(next);
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const finalPos = clampPosition(drag.originX + dx, drag.originY + dy);
      setPosition(finalPos);
      savePosition(finalPos);
      setDragging(false);
    }
    dragRef.current = null;
  }

  function handlePoke() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (phase !== 'normal') return;

    const now = Date.now();
    const isRapid = now - lastClickAtRef.current < RAPID_WINDOW_MS;
    lastClickAtRef.current = now;

    const nextLevel = isRapid ? inflationLevel + 1 : 1;

    if (nextLevel >= POP_CLICKS) {
      triggerBalloonBurst();
      return;
    }

    setInflationLevel(nextLevel);
    clearTimer(deflateTimerRef);

    if (nextLevel === 1) {
      const pick = POKE_CYCLE[pokeIndexRef.current % POKE_CYCLE.length]!;
      pokeIndexRef.current += 1;
      const message = statusHint && pokeIndexRef.current % 2 === 0 ? statusHint : pick.note;
      triggerReaction(pick.state, pick.gesture, message, REACTION_RESET_MS);
    } else {
      const step = INFLATION_STEPS[nextLevel]!;
      triggerReaction(
        step.state ?? 'surprised',
        nextLevel >= 9 ? 'bounce' : 'nod',
        step.note ?? undefined,
        DEFLATE_DELAY_MS + 200,
      );
    }

    deflateTimerRef.current = window.setTimeout(() => {
      setInflationLevel(0);
      deflateTimerRef.current = null;
    }, DEFLATE_DELAY_MS);
  }

  const stepConfig = INFLATION_STEPS[Math.min(inflationLevel, INFLATION_STEPS.length - 1)]!;
  const effectiveState = dragging ? 'dragging' : (overrideState ?? (asleep ? 'sleeping' : state));
  const visibleBubble =
    phase === 'popped' || dragging
      ? null
      : (bubble ?? (hovered && statusHint && inflationLevel === 0 ? statusHint : null));

  // Position anchored cleanly to saved left/top, or default bottom-right.
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const isNearLeft = position ? position.x < vw / 2 : false;
  const isNearTop = position ? position.y < vh / 2 : false;
  const transformOrigin = `${isNearLeft ? '15%' : '85%'} ${isNearTop ? '15%' : '85%'}`;
  const positionStyle: CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : { right: '16px', bottom: '12px' };

  if (minimized) {
    return (
      <div
        className={cn('fixed z-40 print:hidden', className)}
        style={position ? { left: `${position.x}px`, top: `${position.y}px` } : { right: '16px', bottom: '16px' }}
      >
        <button
          type="button"
          onClick={() => {
            setMinimized(false);
            window.setTimeout(() => triggerReaction('waking', 'bounce', 'I’m back!', 2_200), 60);
          }}
          aria-label="Show Onee mascot"
          className={cn(
            'bg-card/90 border-border text-foreground hover:bg-hover inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur-sm transition-colors outline-none',
            'focus-visible:ring-ring/50 focus-visible:ring-2',
          )}
        >
          <span className="size-2.5 rounded-full" style={{ backgroundColor: '#538fe4' }} aria-hidden />
          <span>Onee</span>
          {attention ? <span className="bg-warning size-1.5 rounded-full" aria-hidden /> : null}
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Full-screen balloon burst overlay anchored at Onee's live center */}
      {burstKey > 0 ? (
        <div
          key={burstKey}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden print:hidden"
        >
          <span
            className="onee-shockwave fixed size-24 rounded-full border-4"
            style={{
              left: `${burstOrigin.x - 48}px`,
              top: `${burstOrigin.y - 48}px`,
              borderColor: '#538fe4',
            }}
          />
          <span
            className="onee-pop-label fixed text-lg font-extrabold tracking-tight"
            style={{
              left: `${burstOrigin.x - 22}px`,
              top: `${burstOrigin.y - 16}px`,
              color: '#538fe4',
            }}
          >
            POP!
          </span>
          {burstPieces.map((piece) => (
            <span
              key={piece.id}
              className="onee-burst-piece fixed"
              style={
                {
                  left: `${burstOrigin.x - piece.size / 2}px`,
                  top: `${burstOrigin.y - piece.size / 2}px`,
                  width: piece.shape === 'pill' ? `${piece.size * 1.45}px` : `${piece.size}px`,
                  height: piece.shape === 'pill' ? `${piece.size * 0.62}px` : `${piece.size}px`,
                  borderRadius: piece.shape === 'shard' ? '3px 9999px 9999px 9999px' : '9999px',
                  backgroundColor: piece.color,
                  '--tx': `${piece.tx}px`,
                  '--ty': `${piece.ty}px`,
                  '--rot': `${piece.rot}deg`,
                  animationDelay: `${piece.delay}ms`,
                  animationDuration: `${piece.duration}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      <div
        ref={containerRef}
        style={positionStyle}
        className={cn(
          'fixed z-40 size-28 select-none print:hidden',
          className,
        )}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Crisp floating speech pill anchored neatly outside Onee's head */}
        {visibleBubble ? (
          <div
            role="status"
            aria-live="polite"
            style={{
              transform:
                inflationLevel > 1
                  ? isNearTop
                    ? `translateY(${Math.round((stepConfig.scale - 1) * 84)}px)`
                    : `translateY(-${Math.round((stepConfig.scale - 1) * 84)}px)`
                  : undefined,
            }}
            className={cn(
              'bg-popover/95 border-border/70 text-popover-foreground pointer-events-none absolute z-20 w-max max-w-52 rounded-full border px-3 py-1 text-xs font-medium shadow-sm backdrop-blur-sm transition-all duration-300',
              isNearTop ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
              isNearLeft ? 'left-0' : 'right-0',
            )}
          >
            {visibleBubble}
          </div>
        ) : null}

        <div className="group relative flex size-full items-center justify-center">
          {/* Subtle minimize button revealed only on hover / focus-within */}
          {phase === 'normal' && !dragging ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setMinimized(true);
                setHovered(false);
              }}
              aria-label="Hide Onee mascot"
              className={cn(
                'bg-background/90 border-border/70 text-muted-foreground hover:text-foreground absolute top-0 right-0 z-10 flex size-5 items-center justify-center rounded-full border shadow-xs backdrop-blur-sm transition-opacity outline-none',
                'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-ring/50 focus-visible:ring-2',
              )}
            >
              <XIcon className="size-3" />
            </button>
          ) : null}

          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handlePoke}
            aria-label={`Onee mascot (${reportedState ?? effectiveState}). Drag to move anywhere, or click rapidly to inflate and pop!`}
            className={cn(
              'relative flex size-28 touch-none items-center justify-center rounded-full bg-transparent p-1 outline-none',
              dragging ? 'cursor-grabbing' : 'cursor-grab',
              'focus-visible:ring-ring/40 focus-visible:ring-2',
              phase === 'popped' && 'pointer-events-none opacity-0',
              phase === 'reinflating' && 'onee-reinflate',
            )}
          >
            {/* Soft ambient glow beneath Onee instead of a heavy circular border */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-4 bottom-2 h-4 rounded-full blur-md transition-all duration-300"
              style={{
                backgroundColor:
                  inflationLevel >= 10
                    ? 'rgba(83, 143, 228, 0.6)'
                    : inflationLevel >= 5
                      ? 'rgba(83, 143, 228, 0.4)'
                      : 'rgba(83, 143, 228, 0.24)',
                transform: `scaleX(${1 + inflationLevel * 0.1})`,
              }}
            />

            {attention && phase === 'normal' ? (
              <span
                aria-hidden
                className="bg-warning ring-background absolute top-2 left-3 z-10 size-2.5 rounded-full ring-2"
              />
            ) : null}

            <div
              className={cn(
                'relative flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
                dragging && 'transition-none',
                !dragging && inflationLevel >= 6 && inflationLevel < 11 && 'onee-wobble-soft',
                !dragging && inflationLevel >= 11 && 'onee-wobble-fast',
              )}
              style={{
                transformOrigin,
                transform:
                  phase === 'normal'
                    ? `scale(${dragging ? 1.08 : hovered && inflationLevel === 0 ? 1.06 : stepConfig.scale})`
                    : undefined,
                filter:
                  dragging
                    ? 'drop-shadow(0 14px 26px rgba(17,19,22,0.22))'
                    : inflationLevel >= 10
                      ? 'drop-shadow(0 20px 38px rgba(83,143,228,0.62))'
                      : inflationLevel >= 5
                        ? 'drop-shadow(0 12px 24px rgba(83,143,228,0.42))'
                        : 'drop-shadow(0 8px 16px rgba(17,19,22,0.12))',
              }}
            >
              <Onee
                ref={avatarRef}
                state={effectiveState}
                followPointer
                emphasis={attention || inflationLevel >= 2}
                size={96}
                ariaLabel="Onee"
                onStateChange={(next) => setReportedState(next)}
              />
            </div>
          </button>
        </div>
      </div>
    </>
  );
}
