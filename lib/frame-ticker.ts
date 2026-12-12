const WORKER_SOURCE =
  "let timer = null;" +
  "self.onmessage = (event) => {" +
  "clearInterval(timer);" +
  "if (event.data > 0) { timer = setInterval(() => self.postMessage(0), event.data); }" +
  "};";

type TickerHandle = {
  stop: () => void;
};

function startIntervalTicker(onTick: () => void, intervalMs: number): TickerHandle {
  const timer = window.setInterval(onTick, intervalMs);
  return { stop: () => window.clearInterval(timer) };
}

function startWorkerTicker(
  onTick: () => void,
  intervalMs: number,
  onFailure: () => void,
): TickerHandle | null {
  if (typeof Worker === "undefined" || typeof Blob === "undefined") {
    return null;
  }
  let url: string | null = null;
  try {
    url = URL.createObjectURL(
      new Blob([WORKER_SOURCE], { type: "text/javascript" }),
    );
    const worker = new Worker(url);
    worker.onmessage = onTick;
    worker.onerror = onFailure;
    worker.postMessage(intervalMs);
    const workerUrl = url;
    return {
      stop: () => {
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
      },
    };
  } catch {
    if (url) {
      URL.revokeObjectURL(url);
    }
    return null;
  }
}

export function startFrameTicker(
  onTick: () => void,
  intervalMs: number,
): () => void {
  let handle: TickerHandle | null = null;
  let stopped = false;

  function fallBackToInterval() {
    handle?.stop();
    handle = stopped ? null : startIntervalTicker(onTick, intervalMs);
  }

  handle =
    startWorkerTicker(onTick, intervalMs, fallBackToInterval) ??
    startIntervalTicker(onTick, intervalMs);

  return () => {
    stopped = true;
    handle?.stop();
    handle = null;
  };
}
