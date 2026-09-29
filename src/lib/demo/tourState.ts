import { useSyncExternalStore } from "react";
import { DEMO_STORAGE_KEYS } from "./config";

export type DemoTourStatus = "idle" | "running" | "completed" | "dismissed";

export interface DemoTourState {
  status: DemoTourStatus;
  stepIndex: number;
}

const IDLE_STATE: DemoTourState = { status: "idle", stepIndex: 0 };
const listeners = new Set<() => void>();
let cached: DemoTourState | null = null;

function read(): DemoTourState {
  if (cached) return cached;
  if (typeof window === "undefined") return IDLE_STATE;
  try {
    const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEYS.tour);
    const parsed = raw ? (JSON.parse(raw) as Partial<DemoTourState>) : null;
    cached =
      parsed && typeof parsed.stepIndex === "number" && typeof parsed.status === "string"
        ? { status: parsed.status as DemoTourStatus, stepIndex: parsed.stepIndex }
        : IDLE_STATE;
  } catch {
    cached = IDLE_STATE;
  }
  return cached;
}

function write(next: DemoTourState): void {
  cached = next;
  try {
    window.sessionStorage.setItem(DEMO_STORAGE_KEYS.tour, JSON.stringify(next));
  } catch {
    // Non-fatal: tour state just won't survive a refresh.
  }
  listeners.forEach((listener) => listener());
}

export function getDemoTourState(): DemoTourState {
  return read();
}

export function startDemoTour(stepIndex = 0): void {
  write({ status: "running", stepIndex });
}

export function setDemoTourStep(stepIndex: number): void {
  write({ status: "running", stepIndex });
}

export function endDemoTour(status: "completed" | "dismissed"): void {
  write({ status, stepIndex: read().stepIndex });
}

/** Clear cached state (used when the demo session ends and storage is wiped). */
export function resetDemoTourState(): void {
  cached = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDemoTourState(): DemoTourState {
  return useSyncExternalStore(subscribe, read, () => IDLE_STATE);
}
