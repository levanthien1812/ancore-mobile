import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type { ApiRequestOptions } from '@/shared/api/client';

const maxUploadBytes = 2 * 1024 * 1024;

type PreparedRecording =
  | { upload: NonNullable<ApiRequestOptions['upload']> }
  | { error: string };

export async function prepareRecordingUpload(uri: string, signal: AbortSignal): Promise<PreparedRecording> {
  if (Platform.OS === 'web') {
    const blob = await fetch(uri, { signal }).then((response) => response.blob());
    if (!blob.size) return { error: 'The recording is empty. Record a new message.' };
    const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    const form = new FormData();
    form.append('file', blob, `talk.${extension}`);
    return { upload: form };
  }

  const audio = await new File(uri).bytes();
  if (!audio.byteLength) return { error: 'The phone saved an empty recording. Record a new message.' };

  // Expo Audio's native preset writes AAC in an MPEG-4 container. Use its known
  // media type and the file's bytes so the upload does not depend on OS MIME inference.
  const boundary = `AncoreTalk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const encoder = new TextEncoder();
  const header = encoder.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="talk.m4a"\r\nContent-Type: audio/mp4\r\n\r\n`,
  );
  const footer = encoder.encode(`\r\n--${boundary}--\r\n`);
  const length = header.byteLength + audio.byteLength + footer.byteLength;
  if (length > maxUploadBytes) return { error: 'This recording is too large. Try a shorter message.' };

  const bytes = new Uint8Array(length);
  bytes.set(header);
  bytes.set(audio, header.byteLength);
  bytes.set(footer, header.byteLength + audio.byteLength);
  return { upload: { bytes: bytes.buffer, contentType: `multipart/form-data; boundary=${boundary}` } };
}

export function finishedRecordingUri(status: unknown, fallback: string | null) {
  // Expo's Android stop returns a status bundle even though its JS type is void.
  // Android omits the result URL on failure but can still expose the original URI.
  if (Platform.OS === 'android' && status && typeof status === 'object' && 'durationMillis' in status) {
    return 'url' in status && typeof status.url === 'string' ? status.url : null;
  }
  return fallback;
}
