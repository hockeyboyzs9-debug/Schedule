// Room codes avoid I and O so they can't be confused with 1 and 0.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function newRoomCode(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += LETTERS[Math.floor(rand() * LETTERS.length)];
  return s;
}

export function cleanRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/[^A-Z]/g, '')
    .slice(0, 4);
}

export function isRoomCode(s: string): boolean {
  return /^[A-Z]{4}$/.test(s);
}

export function newSessionId(): string {
  return Math.random().toString(36).slice(2, 10);
}
