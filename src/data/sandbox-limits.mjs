/**
 * The Sandbox file-transfer limits tangle.tools states, in one place.
 *
 * Each value is a constant the published Sandbox SDK (@tangle-network/sandbox on npm) ships and enforces. A docs page is
 * never the source: `pnpm check:llms` reads the latest SDK from the npm registry and fails when a value here differs
 * from the constant of the same name. src/data/llms.md may not type a byte size of its own; it prints these.
 */
export const SANDBOX_SDK = '@tangle-network/sandbox';

const MiB = 1024 * 1024;

export const UPLOAD_LIMITS = {
  /** One box.fs.upload session: the whole file, sent in parts and resumable. */
  session: { constant: 'FILE_UPLOAD_SESSION_MAX_BYTES', bytes: 2 * 1024 * MiB },
  /** One part of a chunked upload. */
  part: { constant: 'FILE_UPLOAD_PART_MAX_BYTES', bytes: MiB },
  /** The decoded content of one single-request file write. */
  singleWrite: { constant: 'FILE_DECODED_WRITE_MAX_BYTES', bytes: 5 * MiB },
};

/** "2 GiB", "1 MiB", "5 MiB". */
export function binarySize(bytes) {
  for (const [unit, size] of [['GiB', 1024 ** 3], ['MiB', MiB], ['KiB', 1024]]) {
    if (bytes >= size) return `${Number((bytes / size).toFixed(1))} ${unit}`;
  }
  return `${bytes} bytes`;
}

/** The upload sentence llms.txt prints. */
export function uploadLimitsText() {
  const { session, part, singleWrite } = UPLOAD_LIMITS;
  return `one file up to ${binarySize(session.bytes)} through box.fs.upload, chunked (${binarySize(part.bytes)} parts) and resumable; single-request writes up to ${binarySize(singleWrite.bytes)}`;
}
