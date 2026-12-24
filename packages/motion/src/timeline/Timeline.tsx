"use client";

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { TimelineContext, type ClipDescriptor, type TimelineContextValue } from "./context.js";
import { useMotionContext } from "../react/MotionConfig.js";
import { shouldReduceMotion } from "../engine/reduced-motion.js";
import { ANIMATE_KEYS, TRANSFORM_KEYS } from "../engine/keyframes.js";
import type { RunningAnimation } from "../engine/driver.js";

export interface TimelineProps {
	duration: number;
	autoPlay?: boolean;
	loop?: boolean;
	onTick?(t: number): void;
	children?: ReactNode;
}

/**
 * List the CSS properties a clip animates.
 * @param clip - The clip to inspect.
 * @returns Property names, with every transform key as `transform`.
 */
function clipProperties(clip: ClipDescriptor): string[] {
	return ANIMATE_KEYS.filter(
		(key) => clip.from[key] !== undefined || clip.to[key] !== undefined,
	).map((key) => (TRANSFORM_KEYS.includes(key) ? "transform" : key));
}

/**
 * Drives a deterministic seekable timeline. Children register themselves
 * via `useTimeline().register(...)`; on play, seek and loop we issue WAAPI
 * animations on each clip's target with `delay = clip.t0 - currentT`,
 * so a fresh play and a play-then-seek both render identically at any
 * given t.
 * @param props - Timeline window + child clips.
 * @param props.duration - Total length of the timeline in ms.
 * @param props.autoPlay - Start playing on mount. Defaults to `false`.
 * @param props.loop - Restart at 0 after reaching `duration`. Defaults to `false`.
 * @param props.onTick - Called with the current time on every clock tick.
 * @param props.children - `Scene`s, `Track`s, and `Clip`s scheduled in this timeline.
 * @returns A `TimelineContext.Provider` exposing play/pause/seek/register.
 */
export function Timeline({
	duration,
	autoPlay = false,
	loop = false,
	onTick,
	children,
}: TimelineProps) {
	const motion = useMotionContext();
	const [isPlaying, setPlaying] = useState(autoPlay);
	const [t, setT] = useState(0);
	const [lateClips, setLateClips] = useState(0);
	const tRef = useRef(0);
	// The clock reading at which the timeline stood at `t`. Seek and loop move it.
	const originRef = useRef({ clock: 0, t: 0 });
	const mountedRef = useRef(false);
	const clipsRef = useRef<Map<string, ClipDescriptor>>(new Map());
	const runningRef = useRef<Map<string, RunningAnimation>>(new Map());

	const reduce = shouldReduceMotion(motion.reducedMotion);

	const moveTo = useCallback((next: number) => {
		tRef.current = next;
		setT(next);
	}, []);

	const issueClips = useCallback(
		(currentT: number, playing: boolean) => {
			for (const anim of runningRef.current.values()) anim.cancel();
			runningRef.current.clear();
			const claimed = new Map<Element, Set<string>>();
			// Later animations win, so start the clips in timeline order.
			for (const clip of [...clipsRef.current.values()].sort((a, b) => a.t0 - b.t0)) {
				const el = document.querySelector(clip.target);
				if (!el) continue;
				const properties = clipProperties(clip);
				const earlier = claimed.get(el);
				const follows = properties.some((property) => earlier?.has(property));
				claimed.set(el, new Set([...(earlier ?? []), ...properties]));
				if (currentT >= clip.t1) {
					runningRef.current.set(
						clip.id,
						motion.driver.animate(el, clip.to, clip.to, { duration: 0 }, { reduce }),
					);
					continue;
				}
				const anim = motion.driver.animate(
					el,
					clip.from,
					clip.to,
					{
						duration: clip.transition.duration,
						delay: clip.t0 - currentT,
						easing: clip.transition.easing,
						// The first clip of a property shows its `from` while it
						// waits. A later one would cover the first if it did too.
						fill: follows ? "forwards" : "both",
					},
					{ reduce },
				);
				if (!playing) anim.pause();
				runningRef.current.set(clip.id, anim);
			}
		},
		[motion.driver, reduce],
	);

	// Live ref over closure values the effects below read. The play loop
	// re-fires on play/pause/duration/loop changes only — driver / clock /
	// onTick swaps mid-flight read through this ref so the loop's `tick`
	// closure stays valid without forcing re-fires that would break rAF
	// scheduling.
	const liveRef = useRef({ issueClips, motionClock: motion.clock, onTick, isPlaying });
	liveRef.current = { issueClips, motionClock: motion.clock, onTick, isPlaying };

	useEffect(() => {
		if (!isPlaying) {
			for (const anim of runningRef.current.values()) anim.pause();
			return;
		}
		const motionClock = liveRef.current.motionClock;
		let stopped = false;
		const restartAt = (next: number, now: number) => {
			originRef.current = { clock: now, t: next };
			liveRef.current.issueClips(next, true);
		};
		// Issue rather than resume: `play()` would rewind the finished clips.
		restartAt(tRef.current, motionClock.now());
		const tick = (now: number) => {
			if (stopped) return;
			const origin = originRef.current;
			let next = origin.t + Math.max(0, now - origin.clock);
			if (next >= duration) {
				if (loop && duration > 0) {
					next %= duration;
					restartAt(next, now);
				} else {
					next = duration;
					stopped = true;
					// Pin the last frame, which the pause below could cut short.
					liveRef.current.issueClips(next, false);
					setPlaying(false);
				}
			}
			moveTo(next);
			liveRef.current.onTick?.(next);
			if (!stopped) cancel = motionClock.schedule(tick);
		};
		let cancel = motionClock.schedule(tick);
		return () => {
			stopped = true;
			cancel();
		};
	}, [isPlaying, duration, loop, moveTo]);

	useEffect(() => {
		mountedRef.current = true;
		const { issueClips, isPlaying } = liveRef.current;
		if (!isPlaying) issueClips(tRef.current, false);
		return () => {
			mountedRef.current = false;
		};
	}, []);

	useEffect(() => {
		if (lateClips === 0) return;
		const { issueClips, isPlaying, motionClock } = liveRef.current;
		const { clock, t } = originRef.current;
		issueClips(isPlaying ? t + Math.max(0, motionClock.now() - clock) : tRef.current, isPlaying);
	}, [lateClips]);

	const value = useMemo<TimelineContextValue>(
		() => ({
			clock: motion.clock,
			t,
			duration,
			isPlaying,
			play: () => {
				if (!isPlaying && tRef.current >= duration) moveTo(0);
				setPlaying(true);
			},
			pause: () => setPlaying(false),
			seek: (next: number) => {
				const clamped = Math.max(0, Math.min(duration, next));
				moveTo(clamped);
				originRef.current = { clock: motion.clock.now(), t: clamped };
				issueClips(clamped, isPlaying);
			},
			register(clip) {
				clipsRef.current.set(clip.id, clip);
				// On mount one pass issues every clip; a later one needs its own.
				if (mountedRef.current) setLateClips((count) => count + 1);
				return () => {
					clipsRef.current.delete(clip.id);
					const running = runningRef.current.get(clip.id);
					running?.cancel();
					runningRef.current.delete(clip.id);
				};
			},
		}),
		[motion.clock, t, duration, isPlaying, issueClips, moveTo],
	);

	return <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>;
}
