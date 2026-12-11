import { useCallback, useEffect, useRef, useState } from "react";
import { loadRecordingAudio } from "../../lib/storage";
import type { Recording } from "../../lib/types";

export type AudioPlayer = {
  activeId: number | null;
  playing: boolean;
  currentMs: number;
  failedId: number | null;
  toggle: (recording: Recording) => Promise<void>;
  stop: () => void;
};

export function useAudioPlayer(): AudioPlayer {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [failedId, setFailedId] = useState<number | null>(null);

  const release = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  useEffect(() => release, [release]);

  const stop = useCallback(() => {
    release();
    setActiveId(null);
    setPlaying(false);
    setCurrentMs(0);
  }, [release]);

  function getAudio(): HTMLAudioElement {
    if (audioRef.current) {
      return audioRef.current;
    }
    const audio = new Audio();
    audio.onplay = () => setPlaying(true);
    audio.onpause = () => setPlaying(false);
    audio.ontimeupdate = () => setCurrentMs(audio.currentTime * 1000);
    audio.onended = () => {
      setPlaying(false);
      setCurrentMs(0);
    };
    audioRef.current = audio;
    return audio;
  }

  async function toggle(recording: Recording) {
    const audio = getAudio();
    if (activeId === recording.id) {
      if (audio.paused) {
        await audio.play().catch(() => setFailedId(recording.id));
      } else {
        audio.pause();
      }
      return;
    }
    release();
    setFailedId(null);
    setCurrentMs(0);
    const stored = await loadRecordingAudio(recording.id);
    if (!stored) {
      setActiveId(null);
      setFailedId(recording.id);
      return;
    }
    urlRef.current = URL.createObjectURL(
      new Blob([stored.data], { type: stored.mimeType }),
    );
    audio.src = urlRef.current;
    setActiveId(recording.id);
    await audio.play().catch(() => setFailedId(recording.id));
  }

  return { activeId, playing, currentMs, failedId, toggle, stop };
}
