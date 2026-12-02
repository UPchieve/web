import { createStore } from 'vuex'
import userModule, { type UserStoreState } from './modules/user'
import volunteerModule from './modules/volunteer'
import socketModule from './modules/socket'
import botConversationsModule, {
  type TutorBotStoreState,
} from './modules/bot-conversations'
import liveMediaModule from './modules/liveMedia'

// TODO: Update with the type of all the modules once convert to TS.
// TODO: Move to a types store file to avoid any potential circular dependency issues
// from the store modules importing this file
export type RootState = {
  user: UserStoreState
  botConversations: TutorBotStoreState
}
export type RootGetters = any

export const storeOptions = {
  modules: {
    user: userModule,
    volunteer: volunteerModule,
    socket: socketModule,
    liveMedia: liveMediaModule,
    botConversations: botConversationsModule,
  },
}

export default createStore(storeOptions)
