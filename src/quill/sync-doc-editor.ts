import { applyUpdate, Doc, encodeStateAsUpdate, encodeStateVector } from 'yjs'

/**
 * Yjs updates are sent over the socket and stored on the server as
 * comma-separated byte lists, e.g. "1,3,227,...".
 */
export const encodeUpdate = (update: Uint8Array): string => update.toString()
export const decodeUpdate = (update: string): Uint8Array =>
  Uint8Array.from(update.split(',').map(Number))

/**
 * Returns a single Yjs update holding everything the local doc has that the
 * server's stored updates don't.
 *
 * Updates are sent once with no acknowledgement, so an update can be lost when
 * a connection dies while still looking open (i.e. server is unavailable).
 * Yjs then considers every later update from that client as pending until the
 * missing one arrives, but it never does, so session partners just stop getting
 * anymore updates from this client.
 *
 * So this computes the diff between the server's doc and the local doc and sends
 * whatever updates are missing to the server again when the client reconnects.
 */
export function getUpdateServerIsMissing(
  localDoc: Doc,
  serverUpdates: string[]
): Uint8Array {
  const serverDoc = new Doc()
  for (const update of serverUpdates) {
    applyUpdate(serverDoc, decodeUpdate(update))
  }
  const serverStateVector = encodeStateVector(serverDoc)
  serverDoc.destroy()
  return encodeStateAsUpdate(localDoc, serverStateVector)
}
