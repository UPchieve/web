type SpeakingSignal = { sessionId: string; isSpeaking: boolean }

export function createSpeakingActivityReporter(
  sessionId: string,
  send: (signal: SpeakingSignal) => void
) {
  let speaking = false
  let heartbeat: ReturnType<typeof setInterval> | undefined

  const update = (isSpeaking: boolean) => {
    if (isSpeaking === speaking) return
    speaking = isSpeaking
    if (heartbeat) clearInterval(heartbeat)
    heartbeat = undefined
    send({ sessionId, isSpeaking })
    if (isSpeaking) {
      heartbeat = setInterval(() => send({ sessionId, isSpeaking: true }), 2000)
    }
  }

  return { update, stop: () => update(false) }
}
