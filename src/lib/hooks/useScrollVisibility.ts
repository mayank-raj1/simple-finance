'use client';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
  type RefObject,
} from "react";

export interface ScrollVisibilityState {
  anchorScrollTop: number;
  visible: boolean;
}

interface ResolveScrollVisibilityStateParams {
  currentScrollTop: number;
  state: ScrollVisibilityState;
  threshold?: number;
  topOffset?: number;
}

interface UseScrollVisibilityOptions {
  scrollContainerRef: RefObject<HTMLElement | null>;
  threshold?: number;
  topOffset?: number;
  onVisibilityChange?: (visible: boolean) => void;
}

export function resolveScrollVisibilityState({
  currentScrollTop,
  state,
  threshold = 8,
  topOffset = 24,
}: ResolveScrollVisibilityStateParams): ScrollVisibilityState {
  const nextScrollTop = Math.max(0, currentScrollTop);

  if (nextScrollTop <= topOffset) {
    return {
      anchorScrollTop: nextScrollTop,
      visible: true,
    };
  }

  const delta = nextScrollTop - state.anchorScrollTop;

  if (state.visible && delta > threshold) {
    return {
      anchorScrollTop: nextScrollTop,
      visible: false,
    };
  }

  if (!state.visible && delta < -threshold) {
    return {
      anchorScrollTop: nextScrollTop,
      visible: true,
    };
  }

  return state;
}

export function useScrollVisibility({
  scrollContainerRef,
  threshold = 8,
  topOffset = 24,
  onVisibilityChange,
}: UseScrollVisibilityOptions) {
  const [state, setState] = useState<ScrollVisibilityState>({
    anchorScrollTop: 0,
    visible: true,
  });
  const handleVisibilityChange = useEffectEvent((visible: boolean) => {
    onVisibilityChange?.(visible);
  });

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;

    if (!scrollContainer) {
      return;
    }

    const handleScroll = () => {
      let nextVisibility: boolean | null = null;

      setState((currentState) => {
        const nextState = resolveScrollVisibilityState({
          currentScrollTop: scrollContainer.scrollTop,
          state: currentState,
          threshold,
          topOffset,
        });

        if (nextState.visible !== currentState.visible) {
          nextVisibility = nextState.visible;
        }

        return nextState;
      });

      if (nextVisibility !== null) {
        handleVisibilityChange(nextVisibility);
      }
    };

    handleScroll();
    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      scrollContainer.removeEventListener("scroll", handleScroll);
    };
  }, [scrollContainerRef, threshold, topOffset]);

  const resetVisibility = useCallback(() => {
    setState({
      anchorScrollTop: Math.max(0, scrollContainerRef.current?.scrollTop ?? 0),
      visible: true,
    });
  }, [scrollContainerRef]);

  return {
    isVisible: state.visible,
    resetVisibility,
  };
}
