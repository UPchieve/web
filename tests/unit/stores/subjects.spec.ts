import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { useSubjectsStore } from '@/stores/subjects'

describe('`subjects` store', () => {
  describe('awaitTopics', () => {
    it('resolves once topics arrive after the call', async () => {
      const store = useSubjectsStore()
      let resolved = false
      const waiting = store.awaitTopics().then(() => {
        resolved = true
      })
      await flushPromises()
      expect(resolved).toBe(false)

      store.topics = [
        { id: 1, name: 'math', displayName: 'Math', iconLink: 'math.svg' },
      ]
      await waiting
      expect(resolved).toBe(true)
    })
  })
})
