import { describe, expect, it } from 'vitest'
import { createStore } from 'vuex'
import { storeOptions } from '@/store'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useFeatureFlagsStore } from '@/stores/feature-flags'

describe('user/shouldForceStudentMode', () => {
  it('returns true for a blocked dual-role user in volunteer mode', () => {
    useFeatureFlagsStore().toggleFlags[
      POSTHOG_FEATURE_FLAGS.BLOCK_STUDENT_COACH_MODE
    ] = true
    const store = createStore({
      ...storeOptions,
      modules: {
        ...storeOptions.modules,
        user: {
          ...storeOptions.modules.user,
          state: {
            ...storeOptions.modules.user.state,
            user: {
              userType: 'volunteer',
              roleContext: { roles: ['student', 'volunteer'] },
            },
          },
        },
      },
    })

    expect(store.getters['user/shouldForceStudentMode']).toBe(true)
  })
})
