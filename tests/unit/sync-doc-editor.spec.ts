import { describe, expect, it } from 'vitest'
import { applyUpdate, Doc } from 'yjs'
import {
  decodeUpdate,
  encodeUpdate,
  getUpdateServerIsMissing,
} from '@/quill/sync-doc-editor'

/**
 * Create a client which optionally has some local updates that are missing
 * on the server (dropUpdates = true)
 */
function createClient(server: string[]) {
  const doc = new Doc()
  const client = { doc, text: doc.getText('quill'), dropUpdates: false }
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin === 'server' || client.dropUpdates) return
    server.push(encodeUpdate(update))
  })
  return client
}

function textFrom(updates: string[]): string {
  const doc = new Doc()
  for (const update of updates) applyUpdate(doc, decodeUpdate(update))
  return doc.getText('quill').toString()
}

function resync(server: string[], localDoc: Doc) {
  for (const update of server)
    applyUpdate(localDoc, decodeUpdate(update), 'server')
  server.push(encodeUpdate(getUpdateServerIsMissing(localDoc, server)))
}

describe('getUpdateServerIsMissing', () => {
  it('fills the gap left by a dropped update so later updates apply', () => {
    const serverState: string[] = []
    const coach = createClient(serverState)

    coach.text.insert(0, 'before.')
    coach.dropUpdates = true
    coach.text.insert(coach.text.length, 'MISSING.')
    coach.dropUpdates = false
    coach.text.insert(coach.text.length, 'after.')

    // it's missing everything starting with the first dropped update
    expect(textFrom(serverState)).toBe('before.')

    // but this will cause all those missed updates to get picked up
    resync(serverState, coach.doc)
    expect(textFrom(serverState)).toBe('before.MISSING.after.')
  })

  it('resends a dropped deletion', () => {
    const serverState: string[] = []
    const coach = createClient(serverState)

    coach.text.insert(0, 'keep remove')
    coach.dropUpdates = true
    coach.text.delete(4, 7)
    coach.dropUpdates = false
    expect(textFrom(serverState)).toBe('keep remove')

    resync(serverState, coach.doc)

    expect(textFrom(serverState)).toBe('keep')
  })

  it('changes nothing when the server already has every update', () => {
    const serverState: string[] = []
    const coach = createClient(serverState)
    coach.text.insert(0, 'all synced')

    resync(serverState, coach.doc)

    expect(textFrom(serverState)).toBe('all synced')
  })

  it('syncs up updates when there are updates missing from both student and coach', () => {
    const serverState: string[] = []
    const coach = createClient(serverState)
    const student = createClient(serverState) // they are synced for now

    // Coach writes C1.C2.C3 but C2. is dropped
    coach.text.insert(0, 'C1.')
    coach.dropUpdates = true
    coach.text.insert(coach.text.length, 'C2.') // missing
    coach.dropUpdates = false
    coach.text.insert(coach.text.length, 'C3.')

    // Student does the same, S2. is dropped
    student.text.insert(0, 'S1.')
    student.dropUpdates = true
    student.text.insert(student.text.length, 'S2.') // missing
    student.dropUpdates = false
    student.text.insert(student.text.length, 'S3.')

    for (const update of serverState)
      applyUpdate(coach.doc, decodeUpdate(update), 'server')
    for (const update of serverState)
      applyUpdate(student.doc, decodeUpdate(update), 'server')

    // Resync coach. It just syncs up the dropped stuff from the coach, b/c
    // the student is responsible for syncing their own dropped updates
    resync(serverState, coach.doc)
    expect(textFrom(serverState)).toContain('C1.C2.C3.')
    expect(textFrom(serverState)).toContain('S1.')
    resync(serverState, student.doc)
    expect(textFrom(serverState)).toContain('C1.C2.C3.')
    expect(textFrom(serverState)).toContain('S1.S2.S3.')
  })
})
