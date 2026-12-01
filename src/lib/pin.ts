// PIN-låset är ett enkelt skydd mot nyfikna blickar, inte kryptering av datan.
async function sha256(text: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Reserv om sidan öppnas utan https (t.ex. via datorns IP-adress under utveckling).
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return 'djb2-' + (h >>> 0).toString(16);
}

export function newSalt(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  return sha256(salt + ':' + pin);
}
