"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { driver, type Driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import "./demoTour.css";
import { useAuth } from "@/contexts/AuthContext";
import { DEMO_TOUR_STEPS, type DemoTourStep } from "@/lib/demo/tourSteps";
import {
  endDemoTour,
  getDemoTourState,
  setDemoTourStep,
  useDemoTourState,
} from "@/lib/demo/tourState";

const NAVIGATION_TIMEOUT_MS = 8000;
const TARGET_TIMEOUT_MS = 6000;

/** Pages where the tour should never render (the pre-dashboard flow). */
const TOURLESS_PATHS = ["/login", "/onboarding"];

function findVisibleTarget(key: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`);
  for (const element of Array.from(candidates)) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return element;
  }
  return null;
}

function isOnStepPage(step: DemoTourStep): boolean {
  const target = new URL(step.path, window.location.origin);
  return window.location.pathname === target.pathname && window.location.search === target.search;
}

function waitFor<T>(
  check: () => T | null | false,
  timeoutMs: number,
  isCancelled: () => boolean
): Promise<T | null> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const poll = () => {
      if (isCancelled()) return resolve(null);
      const value = check();
      if (value) return resolve(value);
      if (Date.now() - startedAt > timeoutMs) return resolve(null);
      window.setTimeout(poll, 100);
    };
    poll();
  });
}

function toDriveStep(step: DemoTourStep): DriveStep {
  return {
    element: step.target
      ? () => (findVisibleTarget(step.target as string) ?? undefined) as unknown as Element
      : undefined,
    popover: {
      title: step.title,
      description: step.description,
      side: step.side,
      align: step.align ?? "start",
    },
  };
}

/**
 * Multi-page guided tour for demo mode. A single driver.js instance holds every step so
 * progress reads "n of total"; when the next step lives on another route the driver is torn
 * down, we navigate, wait for the target to render, then resume at that step.
 */
export function DemoTour() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const tour = useDemoTourState();
  const driverRef = useRef<Driver | null>(null);
  const directionRef = useRef<1 | -1>(1);

  const destroyDriver = useCallback(() => {
    driverRef.current?.destroy();
    driverRef.current = null;
  }, []);

  const goTo = useCallback((index: number) => {
    const current = getDemoTourState().stepIndex;
    directionRef.current = index >= current ? 1 : -1;
    if (index >= DEMO_TOUR_STEPS.length) {
      endDemoTour("completed");
      return;
    }
    setDemoTourStep(Math.max(0, index));
  }, []);

  const getDriver = useCallback((): Driver => {
    if (driverRef.current) return driverRef.current;

    const instance = driver({
      steps: DEMO_TOUR_STEPS.map(toDriveStep),
      showProgress: true,
      progressText: "{{current}} of {{total}}",
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Finish",
      popoverClass: "sf-demo-tour",
      overlayColor: "#050505",
      overlayOpacity: 0.72,
      stagePadding: 8,
      stageRadius: 14,
      smoothScroll: true,
      allowKeyboardControl: true,
      disableActiveInteraction: true,
      onNextClick: () => goTo(getDemoTourState().stepIndex + 1),
      onPrevClick: () => goTo(getDemoTourState().stepIndex - 1),
      // Fired only for user-initiated closes (close button, Esc, overlay click).
      onDestroyStarted: () => {
        const isLast = getDemoTourState().stepIndex >= DEMO_TOUR_STEPS.length - 1;
        endDemoTour(isLast ? "completed" : "dismissed");
      },
    });

    driverRef.current = instance;
    return instance;
  }, [goTo]);

  const tourAllowed =
    Boolean(user) && !TOURLESS_PATHS.some((path) => pathname?.startsWith(path));

  useEffect(() => {
    if (!tourAllowed || tour.status !== "running") {
      destroyDriver();
      return;
    }

    const step = DEMO_TOUR_STEPS[tour.stepIndex];
    if (!step) {
      endDemoTour("completed");
      return;
    }

    let cancelled = false;
    const isCancelled = () => cancelled;

    const run = async () => {
      if (!isOnStepPage(step)) {
        destroyDriver();
        router.push(step.path);
        const arrived = await waitFor(() => isOnStepPage(step), NAVIGATION_TIMEOUT_MS, isCancelled);
        if (!arrived || cancelled) return;
      }

      step.before?.();

      if (step.target) {
        const target = await waitFor(
          () => findVisibleTarget(step.target as string),
          step.optional ? 1500 : TARGET_TIMEOUT_MS,
          isCancelled
        );
        if (cancelled) return;
        if (!target && step.optional) {
          goTo(tour.stepIndex + directionRef.current);
          return;
        }
        target?.scrollIntoView({ block: "center", behavior: "smooth" });
        // Let smooth scrolling and entrance animations settle before measuring.
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        if (cancelled) return;
      }

      const instance = getDriver();
      if (instance.isActive()) {
        instance.moveTo(tour.stepIndex);
      } else {
        instance.drive(tour.stepIndex);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [destroyDriver, getDriver, goTo, router, tour.status, tour.stepIndex, tourAllowed]);

  useEffect(() => destroyDriver, [destroyDriver]);

  return null;
}
