import { createStore } from 'vuex'
import userModule, { type UserStoreState } from './modules/user'

// TODO: Update with the type of all the modules once convert to TS.
// TODO: Move to a types store file to avoid any potential circular dependency issues
// from the store modules importing this file
export type RootState = {
  user: UserStoreState
}
export type RootGetters = any

export const storeOptions = {
  modules: {
    user: userModule,
  },
}

export default createStore(storeOptions)
