import { readBlobAsArrayBuffer } from "./audio-encoding";
import { convertRecordingAudio, EXPORT_EXTENSION } from "./audio-export";
import { makeUniqueFileNames, sanitizeFileName } from "./download";
import { loadRecordingAudio } from "./storage";
import type { Recording, RecordingFolder } from "./types";
import { createZip, type ZipEntry } from "./zip";

export type ExportedFile = {
  blob: Blob;
  fileName: string;
};

export class ExportError extends Error {}

async function convertRecording(recording: Recording): Promise<Blob> {
  const stored = await loadRecordingAudio(recording.id);
  if (!stored) {
    throw new ExportError(`Audio of ${recording.name} is missing`);
  }
  return convertRecordingAudio(stored.data);
}

export async function exportRecording(
  recording: Recording,
): Promise<ExportedFile> {
  return {
    blob: await convertRecording(recording),
    fileName: `${sanitizeFileName(recording.name, "Recording")}.${EXPORT_EXTENSION}`,
  };
}

export async function exportFolder(
  folder: RecordingFolder,
  recordings: Recording[],
): Promise<ExportedFile> {
  if (recordings.length === 0) {
    throw new ExportError("The folder has no recordings");
  }
  const fileNames = makeUniqueFileNames(
    recordings.map((recording) => recording.name),
    EXPORT_EXTENSION,
  );
  const entries: ZipEntry[] = [];
  for (const [index, recording] of recordings.entries()) {
    const converted = await convertRecording(recording);
    entries.push({
      name: fileNames[index],
      data: new Uint8Array(await readBlobAsArrayBuffer(converted)),
      modifiedAt: recording.createdAt,
    });
  }
  return {
    blob: createZip(entries),
    fileName: `${sanitizeFileName(folder.name, "Recordings")}.zip`,
  };
}
