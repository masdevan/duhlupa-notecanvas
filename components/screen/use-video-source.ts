import { useEffect, useState } from "react";
import { loadVideoData } from "../../lib/storage";

export type VideoSource = {
  url: string | null;
  failed: boolean;
};

export function useVideoSource(clipId: number): VideoSource {
  const [source, setSource] = useState<{
    clipId: number;
    url: string | null;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    loadVideoData(clipId).then(
      (stored) => {
        if (cancelled) {
          return;
        }
        if (!stored) {
          setSource({ clipId, url: null, failed: true });
          return;
        }
        url = URL.createObjectURL(
          new Blob([stored.data], { type: stored.mimeType }),
        );
        setSource({ clipId, url, failed: false });
      },
      () => {
        if (!cancelled) {
          setSource({ clipId, url: null, failed: true });
        }
      },
    );
    return () => {
      cancelled = true;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [clipId]);

  if (!source || source.clipId !== clipId) {
    return { url: null, failed: false };
  }
  return { url: source.url, failed: source.failed };
}
