import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeSpeechApi } from '../services/api';

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused';

export function useAudioPlayer() {
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle');
  const [currentText, setCurrentText] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const requestIdRef = useRef(0);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlaybackState('idle');
    setCurrentText(null);
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      cacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      cacheRef.current.clear();
    };
  }, []);

  const playWithBrowserFallback = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setPlaybackState('idle');
      setCurrentText(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    utterance.onend = () => {
      setPlaybackState('idle');
      setCurrentText(null);
    };
    utterance.onerror = () => {
      setPlaybackState('idle');
      setCurrentText(null);
    };
    setPlaybackState('playing');
    window.speechSynthesis.speak(utterance);
  }, []);

  const togglePlayPause = useCallback(
    async (text: string) => {
      const normalized = text.trim();
      if (!normalized) return;

      // Toggle pause/resume on the currently active audio clip
      if (currentText === normalized) {
        if (playbackState === 'playing') {
          if (audioRef.current) {
            audioRef.current.pause();
            setPlaybackState('paused');
          } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.pause();
            setPlaybackState('paused');
          }
          return;
        }
        if (playbackState === 'paused') {
          if (audioRef.current) {
            await audioRef.current.play().catch(() => {});
            setPlaybackState('playing');
          } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.resume();
            setPlaybackState('playing');
          }
          return;
        }
        if (playbackState === 'loading') {
          return;
        }
      }

      stop();
      const myReqId = ++requestIdRef.current;
      setCurrentText(normalized);
      setPlaybackState('loading');

      try {
        let objectUrl = cacheRef.current.get(normalized);
        if (!objectUrl) {
          const { audioBase64, mimeType } = await synthesizeSpeechApi(normalized);
          if (myReqId !== requestIdRef.current) return;

          const binary = atob(audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
          objectUrl = URL.createObjectURL(blob);
          cacheRef.current.set(normalized, objectUrl);
        }

        if (myReqId !== requestIdRef.current) return;

        const audio = new Audio(objectUrl);
        audioRef.current = audio;
        audio.onended = () => {
          if (myReqId === requestIdRef.current) {
            setPlaybackState('idle');
            setCurrentText(null);
          }
        };
        audio.onerror = () => {
          if (myReqId === requestIdRef.current) {
            playWithBrowserFallback(normalized);
          }
        };
        await audio.play();
        if (myReqId === requestIdRef.current) {
          setPlaybackState('playing');
        }
      } catch {
        if (myReqId === requestIdRef.current) {
          playWithBrowserFallback(normalized);
        }
      }
    },
    [currentText, playbackState, stop, playWithBrowserFallback]
  );

  return { playbackState, currentText, togglePlayPause, stop };
}
