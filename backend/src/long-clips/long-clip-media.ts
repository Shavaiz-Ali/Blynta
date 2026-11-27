import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { assertNotCancelled } from '../jobs/cancellation-context';

export async function mediaHash(path: string) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) {
    assertNotCancelled();
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}
