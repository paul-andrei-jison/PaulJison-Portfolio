'use client';
import { useSyncExternalStore } from 'react';

// Module-level so every component using the hook shares one mute state and AudioContext.
// The context only exists while audio is enabled.
let context: AudioContext | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => context !== null;
const getServerSnapshot = () => false;

/** Call from a user gesture (e.g. onClick) so the browser allows audio to start. */
function toggleAudio(): void {
  if (context) {
    void context.close();
    context = null;
  } else {
    context = new AudioContext();
  }
  listeners.forEach((listener) => listener());
}

/** Short, crisp high-frequency tick. */
function playHoverClick(): void {
  if (!context) return;
  const now = context.currentTime;
  const duration = 0.03;

  const oscillator = context.createOscillator();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(4200, now);
  oscillator.frequency.exponentialRampToValueAtTime(2400, now + duration);

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

/** Low, short ratchet knock, like a dial clicking into its next position. */
function playMechanicalClick(): void {
  if (!context) return;
  const now = context.currentTime;
  const duration = 0.05;

  const oscillator = context.createOscillator();
  oscillator.type = 'square';
  oscillator.frequency.setValueAtTime(240, now);
  oscillator.frequency.exponentialRampToValueAtTime(70, now + duration);

  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(filter).connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

/** Soft noise swept through a band-pass filter. */
function playTransitionSweep(): void {
  if (!context) return;
  const now = context.currentTime;
  const duration = 0.7;

  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const noise = context.createBufferSource();
  noise.buffer = buffer;

  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 4;
  filter.frequency.setValueAtTime(250, now);
  filter.frequency.exponentialRampToValueAtTime(3200, now + duration);

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  noise.connect(filter).connect(gain).connect(context.destination);
  noise.start(now);
}

export function useSciFiAudio() {
  const isEnabled = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { isEnabled, toggleAudio, playHoverClick, playMechanicalClick, playTransitionSweep };
}
