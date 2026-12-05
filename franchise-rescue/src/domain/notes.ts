import type { Career, InboxItem } from './types';

let seq = 0;
export function note(c: Career, kind: InboxItem['kind'], title: string, body: string) {
  c.inbox.unshift({ id: `m${c.season}-${c.day}-${c.revision}-${c.inbox.length}-${seq++}`, day: c.day, title, body, read: false, kind });
  if (c.inbox.length > 200) c.inbox.length = 200;
}
