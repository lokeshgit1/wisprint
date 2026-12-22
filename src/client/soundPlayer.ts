"use client";

import { useSyncExternalStore } from "react";

const SOUND_STORAGE_KEY = "xr:sound_enabled";
const SOUND_EVENT_NAME = "xr:sound-preference-changed";

let audioContextInstance: AudioContext | null = null;

function readSoundPreference(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "true" : "false");
    window.dispatchEvent(new Event(SOUND_EVENT_NAME));
  } catch {
    // Ignore storage quota / privacy mode restrictions cleanly.
  }
}

function subscribeSoundPreference(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SOUND_STORAGE_KEY) {
      callback();
    }
  };
  const onCustom = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(SOUND_EVENT_NAME, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SOUND_EVENT_NAME, onCustom);
  };
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribeSoundPreference, readSoundPreference, () => false);
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!audioContextInstance) {
    audioContextInstance = new Ctor();
  }
  return audioContextInstance;
}

/**
 * Plays a short (< 0.5 s) two-note chime when audio playback is permitted.
 * Fails silently if browser autoplay policy blocks sound before interaction.
 */
export function playNewOrderChime(force = false): void {
  if (!force && !readSoundPreference()) {
    return;
  }
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: now, duration: 0.14 },
      { freq: 1174.66, start: now + 0.13, duration: 0.24 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, note.start);

      gain.gain.setValueAtTime(0.001, note.start);
      gain.gain.exponentialRampToValueAtTime(0.11, note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(note.start);
      osc.stop(note.start + note.duration + 0.02);
    }
  } catch {
    // Do not throw if browser denies Web Audio.
  }
}

export function toggleSoundPreference(): boolean {
  const next = !readSoundPreference();
  setSoundEnabled(next);
  if (next) {
    playNewOrderChime(true);
  }
  return next;
}
