import { useEffect, useRef } from "react";
import type { cue } from "../domain/timer";

const tones = {
  start: [880],
  tick: [510],
  side: [660, 990],
  rest: [440, 440],
  end: [523, 659, 784, 1046],
};
export function useSignals(active: boolean) {
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    async function request() {
      if (document.visibilityState !== "visible" || (lock && !lock.released))
        return;
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (stopped) await acquired.release();
        else lock = acquired;
      } catch {
        /* Some devices or power modes deny screen locks. */
      }
    }
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => {});
    };
  }, [active]);
  function enable() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {});
    } catch {
      /* Countdown remains visible without audio. */
    }
  }
  function signal(kind: ReturnType<typeof cue>) {
    const ctx = audio.current;
    if (!ctx || !kind || ctx.state !== "running") return;
    tones[kind].forEach((frequency, i) => {
      const start = ctx.currentTime + i * 0.19;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.17);
    });
  }
  return { enable, signal };
}
