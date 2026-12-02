import { io, type Socket } from 'socket.io-client'
import config from './config'
import { getClientUUID } from './services/PresenceService'

export const socket: Socket = io(config.socketAddress, {
  autoConnect: false,
  withCredentials: true,
  query: {
    clientUUID: getClientUUID(),
  },
})
