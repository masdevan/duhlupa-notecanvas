import { useEffect, useState } from "react";
import { openCamera, stopStream } from "../../lib/media-capture";

export type CameraPreview = {
  stream: MediaStream | null;
  failed: boolean;
};

export function useCameraPreview(enabled: boolean): CameraPreview {
  const [preview, setPreview] = useState<CameraPreview>({
    stream: null,
    failed: false,
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    let opened: MediaStream | null = null;
    openCamera().then(
      (stream) => {
        if (cancelled) {
          stopStream(stream);
          return;
        }
        opened = stream;
        setPreview({ stream, failed: false });
      },
      () => {
        if (!cancelled) {
          setPreview({ stream: null, failed: true });
        }
      },
    );
    return () => {
      cancelled = true;
      stopStream(opened);
      setPreview({ stream: null, failed: false });
    };
  }, [enabled]);

  return enabled ? preview : { stream: null, failed: false };
}
