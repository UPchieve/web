const isSocketDisconnectError = (err: Error) =>
  err.message.includes('Socket.io connection for user')

export { isSocketDisconnectError }
