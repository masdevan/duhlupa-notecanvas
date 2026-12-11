const WAV_HEADER_SIZE = 44;
const BYTES_PER_SAMPLE = 2;
const PCM_FORMAT = 1;
const BITS_PER_SAMPLE = 16;
const INT16_MAX = 0x7fff;
const INT16_MIN = 0x8000;

export const EXPORT_EXTENSION = "wav";
export const EXPORT_MIME_TYPE = "audio/wav";

type AudioContextConstructor = typeof AudioContext;

function writeText(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

export function encodeWav(
  channels: Float32Array[],
  sampleRate: number,
): ArrayBuffer {
  const channelCount = channels.length;
  const frameCount = channelCount === 0 ? 0 : channels[0].length;
  const dataSize = frameCount * channelCount * BYTES_PER_SAMPLE;
  const buffer = new ArrayBuffer(WAV_HEADER_SIZE + dataSize);
  const view = new DataView(buffer);

  writeText(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeText(view, 8, "WAVE");
  writeText(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, PCM_FORMAT, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channelCount * BYTES_PER_SAMPLE, true);
  view.setUint16(32, channelCount * BYTES_PER_SAMPLE, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeText(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = WAV_HEADER_SIZE;
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (const channel of channels) {
      const sample = Math.max(-1, Math.min(1, channel[frame]));
      view.setInt16(offset, sample < 0 ? sample * INT16_MIN : sample * INT16_MAX, true);
      offset += BYTES_PER_SAMPLE;
    }
  }
  return buffer;
}

function getAudioContextClass(): AudioContextConstructor | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextConstructor })
      .webkitAudioContext
  );
}

export function isExportSupported(): boolean {
  return getAudioContextClass() !== undefined;
}

async function decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
  const ContextClass = getAudioContextClass();
  if (!ContextClass) {
    throw new Error("Audio decoding is not supported");
  }
  const context = new ContextClass();
  try {
    return await context.decodeAudioData(data.slice(0));
  } finally {
    void context.close?.();
  }
}

export async function convertRecordingAudio(data: ArrayBuffer): Promise<Blob> {
  const decoded = await decodeAudio(data);
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) =>
    decoded.getChannelData(index),
  );
  return new Blob([encodeWav(channels, decoded.sampleRate)], {
    type: EXPORT_MIME_TYPE,
  });
}
