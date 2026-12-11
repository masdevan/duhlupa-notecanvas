import { afterEach, describe, expect, it, vi } from "vitest";
import { readBlobAsArrayBuffer } from "../../lib/audio-encoding";
import {
  EXPORT_EXTENSION,
  EXPORT_MIME_TYPE,
  convertRecordingAudio,
  encodeWav,
  isExportSupported,
} from "../../lib/audio-export";

function text(view: DataView, offset: number, length: number): string {
  return String.fromCharCode(
    ...Array.from({ length }, (_, index) => view.getUint8(offset + index)),
  );
}

describe("audio-export", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("encodeWav", () => {
    it("writes a valid pcm header", () => {
      const view = new DataView(encodeWav([new Float32Array(10)], 48000));
      expect(text(view, 0, 4)).toBe("RIFF");
      expect(text(view, 8, 4)).toBe("WAVE");
      expect(text(view, 12, 4)).toBe("fmt ");
      expect(view.getUint32(16, true)).toBe(16);
      expect(view.getUint16(20, true)).toBe(1);
      expect(view.getUint16(22, true)).toBe(1);
      expect(view.getUint32(24, true)).toBe(48000);
      expect(view.getUint32(28, true)).toBe(96000);
      expect(view.getUint16(32, true)).toBe(2);
      expect(view.getUint16(34, true)).toBe(16);
      expect(text(view, 36, 4)).toBe("data");
    });

    it("records the sizes of the file and of the audio", () => {
      const buffer = encodeWav([new Float32Array(10)], 8000);
      const view = new DataView(buffer);
      expect(buffer.byteLength).toBe(44 + 20);
      expect(view.getUint32(4, true)).toBe(buffer.byteLength - 8);
      expect(view.getUint32(40, true)).toBe(20);
    });

    it("converts samples to signed 16 bit values", () => {
      const view = new DataView(encodeWav([new Float32Array([0, 0.5, -0.5, 1, -1])], 8000));
      const read = (index: number) => view.getInt16(44 + index * 2, true);
      expect(read(0)).toBe(0);
      expect(read(1)).toBe(Math.trunc(0.5 * 0x7fff));
      expect(read(2)).toBe(-0x4000);
      expect(read(3)).toBe(0x7fff);
      expect(read(4)).toBe(-0x8000);
    });

    it("keeps samples that are too loud inside the range", () => {
      const view = new DataView(encodeWav([new Float32Array([3, -3])], 8000));
      expect(view.getInt16(44, true)).toBe(0x7fff);
      expect(view.getInt16(46, true)).toBe(-0x8000);
    });

    it("interleaves the channels", () => {
      const left = new Float32Array([1, 0]);
      const right = new Float32Array([-1, 0.5]);
      const view = new DataView(encodeWav([left, right], 44100));
      expect(view.getUint16(22, true)).toBe(2);
      expect(view.getUint32(28, true)).toBe(44100 * 4);
      expect(view.getUint16(32, true)).toBe(4);
      expect(view.getInt16(44, true)).toBe(0x7fff);
      expect(view.getInt16(46, true)).toBe(-0x8000);
      expect(view.getInt16(48, true)).toBe(0);
      expect(view.getInt16(50, true)).toBe(Math.trunc(0.5 * 0x7fff));
    });

    it("makes a header only file for no audio", () => {
      expect(encodeWav([], 8000).byteLength).toBe(44);
      expect(encodeWav([new Float32Array(0)], 8000).byteLength).toBe(44);
    });
  });

  describe("convertRecordingAudio", () => {
    function stubContext(options: { fail?: boolean } = {}) {
      const close = vi.fn(() => Promise.resolve());
      const decodeAudioData = vi.fn(async (data: ArrayBuffer) => {
        if (options.fail) {
          throw new Error("cannot decode");
        }
        expect(data.byteLength).toBeGreaterThan(0);
        return {
          numberOfChannels: 1,
          sampleRate: 16000,
          getChannelData: () => new Float32Array([0, 1, -1]),
        };
      });
      class FakeContext {
        decodeAudioData = decodeAudioData;
        close = close;
      }
      vi.stubGlobal("AudioContext", FakeContext);
      return { close, decodeAudioData };
    }

    it("exports a wav file", () => {
      expect(EXPORT_EXTENSION).toBe("wav");
      expect(EXPORT_MIME_TYPE).toBe("audio/wav");
    });

    it("decodes the recording and returns it as wav", async () => {
      stubContext();
      const blob = await convertRecordingAudio(new Uint8Array([1, 2, 3, 4]).buffer);
      expect(blob.type).toBe("audio/wav");
      const view = new DataView(await readBlobAsArrayBuffer(blob));
      expect(text(view, 0, 4)).toBe("RIFF");
      expect(view.getUint32(24, true)).toBe(16000);
      expect(view.getInt16(48, true)).toBe(-0x8000);
    });

    it("does not give away the stored data to the decoder", async () => {
      const { decodeAudioData } = stubContext();
      const original = new Uint8Array([1, 2, 3, 4]).buffer;
      await convertRecordingAudio(original);
      expect(decodeAudioData.mock.calls[0][0]).not.toBe(original);
      expect(original.byteLength).toBe(4);
    });

    it("releases the audio context afterwards", async () => {
      const { close } = stubContext();
      await convertRecordingAudio(new Uint8Array(4).buffer);
      expect(close).toHaveBeenCalledTimes(1);
    });

    it("releases the audio context when decoding fails", async () => {
      const { close } = stubContext({ fail: true });
      await expect(convertRecordingAudio(new Uint8Array(4).buffer)).rejects.toThrow(
        "cannot decode",
      );
      expect(close).toHaveBeenCalledTimes(1);
    });

    it("fails clearly without audio support", async () => {
      vi.stubGlobal("AudioContext", undefined);
      await expect(convertRecordingAudio(new Uint8Array(4).buffer)).rejects.toThrow(
        "not supported",
      );
    });
  });

  describe("isExportSupported", () => {
    it("is true when the browser can decode audio", () => {
      vi.stubGlobal("AudioContext", class {});
      expect(isExportSupported()).toBe(true);
    });

    it("uses the prefixed audio context when needed", () => {
      vi.stubGlobal("AudioContext", undefined);
      vi.stubGlobal("webkitAudioContext", class {});
      expect(isExportSupported()).toBe(true);
    });

    it("is false without any audio context", () => {
      vi.stubGlobal("AudioContext", undefined);
      vi.stubGlobal("webkitAudioContext", undefined);
      expect(isExportSupported()).toBe(false);
    });
  });
});
