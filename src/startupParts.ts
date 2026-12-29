export type StartupParts = { id: string; count: number; chars: number };

// Only a digest and locally generated integer can enter the relative URL.
// Work is bounded even when the archive contains hundreds of segments.
export async function assembleStartup(parts: StartupParts, read: (path: string) => Promise<string>,
  idle: () => Promise<void> = async () => {}) {
  const { id, count, chars } = parts;
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id) || !Number.isSafeInteger(count) ||
      count < 1 || !Number.isSafeInteger(chars) || chars < 1 || count > Math.ceil(chars * 3 / 1048573))
    throw Error('Invalid startup transport');
  const chunks: string[] = [];
  let next = 0;
  async function worker() {
    while (next < count) {
      const index = next++;
      const body = await read('catalog-parts/' + id + '-' + index + '.json');
      await idle();
      const part = JSON.parse(body);
      if (part.id !== id || part.index !== index || !part.text || typeof part.text !== 'string' ||
          part.text.length > 1048576) throw Error('Mismatched startup part');
      chunks[index] = part.text;
    }
  }
  await Promise.all(Array.from({ length: Math.min(count, 3) }, worker));
  await idle();
  const raw = chunks.join('');
  if (raw.length !== chars) throw Error('Truncated startup transport');
  return raw;
}
