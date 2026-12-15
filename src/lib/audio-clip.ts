/** Canonical PCM16 WAV clips keep server-side duration validation independent of browser metadata. */
export function pcmWavDuration(
  header: Uint8Array,
  fileSize: number,
  precision: 16 | 24 = 16,
): number | null {
  if (header.length < 44) return null;
  const text = (a: number, b: number) => String.fromCharCode(...header.subarray(a, b));
  const v = new DataView(header.buffer, header.byteOffset, header.byteLength);
  if (
    text(0, 4) !== "RIFF" ||
    text(8, 12) !== "WAVE" ||
    text(12, 16) !== "fmt " ||
    text(36, 40) !== "data" ||
    v.getUint32(16, true) !== 16 ||
    v.getUint16(20, true) !== 1
  )
    return null;
  const channels = v.getUint16(22, true),
    rate = v.getUint32(24, true),
    bytes = v.getUint32(28, true),
    size = v.getUint32(40, true);
  const frameSize = channels * (precision / 8);
  if (
    channels < 1 ||
    channels > 2 ||
    rate < 16000 ||
    rate > 96000 ||
    v.getUint16(34, true) !== precision ||
    v.getUint16(32, true) !== frameSize ||
    bytes !== rate * frameSize ||
    size % frameSize !== 0 ||
    size + 44 !== fileSize ||
    v.getUint32(4, true) + 8 !== fileSize
  )
    return null;
  return size / bytes;
}
export function encodeAudioClip(
  buffer: Pick<AudioBuffer, "sampleRate" | "length" | "numberOfChannels" | "getChannelData">,
  start: number,
  duration: number,
  quality: "mono16" | "stereo24" = "mono16",
): Blob {
  const rate = buffer.sampleRate,
    offset = Math.round(start * rate),
    length = Math.min(Math.round(duration * rate), buffer.length - offset);
  const mono = quality === "mono16";
  const channelCount = mono ? 1 : Math.min(buffer.numberOfChannels, 2);
  const bytesPerSample = mono ? 2 : 3;
  const frameSize = channelCount * bytesPerSample;
  const bytes = new ArrayBuffer(44 + length * frameSize),
    v = new DataView(bytes);
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, bytes.byteLength - 8, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channelCount, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * frameSize, true);
  v.setUint16(32, frameSize, true);
  v.setUint16(34, bytesPerSample * 8, true);
  text(36, "data");
  v.setUint32(40, length * frameSize, true);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );
  if (!mono) {
    let cursor = 44;
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < channelCount; channel++) {
        const sample = Math.max(-1, Math.min(1, channels[channel][offset + i]));
        const integer = Math.round(sample * (sample < 0 ? 8388608 : 8388607));
        v.setUint8(cursor++, integer & 255);
        v.setUint8(cursor++, (integer >> 8) & 255);
        v.setUint8(cursor++, (integer >> 16) & 255);
      }
    }
    return new Blob([bytes], { type: "audio/wav" });
  }
  for (let i = 0; i < length; i++) {
    const value = Math.max(
      -1,
      Math.min(
        1,
        channels.reduce((sum, channel) => sum + channel[offset + i], 0) / channels.length,
      ),
    );
    v.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return new Blob([bytes], { type: "audio/wav" });
}
