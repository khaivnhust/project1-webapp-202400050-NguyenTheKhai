import { useCallback, useEffect, useRef, useState } from 'react';

const BASE_INTERVAL_MS = 650;

export function usePlayback(totalSteps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [prevStepIndex, setPrevStepIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stepIndexRef = useRef(0);

  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  useEffect(() => {
    setStepIndex(0);
    setPrevStepIndex(-1);
    setIsPlaying(false);
  }, [totalSteps]);

  const goTo = useCallback(
    (nextIdx) => {
      if (totalSteps <= 0) return;
      const clamped = Math.max(0, Math.min(totalSteps - 1, nextIdx));
      setPrevStepIndex(stepIndexRef.current);
      setStepIndex(clamped);
    },
    [totalSteps]
  );

  const goFirst = useCallback(() => {
    setIsPlaying(false);
    goTo(0);
  }, [goTo]);

  const goLast = useCallback(() => {
    setIsPlaying(false);
    goTo(Math.max(0, totalSteps - 1));
  }, [goTo, totalSteps]);

  const goPrev = useCallback(() => {
    setIsPlaying(false);
    goTo(stepIndexRef.current - 1);
  }, [goTo]);

  const goNext = useCallback(() => {
    setIsPlaying(false);
    goTo(stepIndexRef.current + 1);
  }, [goTo]);

  const togglePlay = useCallback(() => {
    if (totalSteps <= 1) return;
    setIsPlaying((playing) => {
      if (!playing && stepIndexRef.current >= totalSteps - 1) {
        setPrevStepIndex(stepIndexRef.current);
        setStepIndex(0);
      }
      return !playing;
    });
  }, [totalSteps]);

  useEffect(() => {
    if (!isPlaying || totalSteps <= 1) return undefined;
    const delay = Math.max(60, Math.round(BASE_INTERVAL_MS / speed));
    const timer = setInterval(() => {
      const current = stepIndexRef.current;
      if (current >= totalSteps - 1) {
        setIsPlaying(false);
        return;
      }
      setPrevStepIndex(current);
      setStepIndex(current + 1);
    }, delay);
    return () => clearInterval(timer);
  }, [isPlaying, speed, totalSteps]);

  useEffect(() => {
    if (totalSteps <= 0) return undefined;
    const handleKeyDown = (e) => {
      const active = document.activeElement;
      if (active) {
        const tag = active.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
          return;
        }
        if (active.closest && active.closest('.monaco-editor')) {
          return;
        }
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        goLast();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [totalSteps, goPrev, goNext, goFirst, goLast, togglePlay]);

  return {
    stepIndex,
    prevStepIndex,
    isPlaying,
    speed,
    setSpeed,
    setIsPlaying,
    goTo,
    goFirst,
    goPrev,
    goNext,
    goLast,
    togglePlay,
  };
}
