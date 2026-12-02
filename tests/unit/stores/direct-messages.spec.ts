import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { networkErrorFromServer } from '../helpers/network-error'

describe('`direct-messages` store', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function build() {
    setActivePinia(createPinia())
    return useDirectMessagesStore()
  }

  describe('fetchUnreadDirectMessages', () => {
    it('stores the ids of users who sent unread messages', async () => {
      const store = build()
      vi.spyOn(NetworkService, 'getUnreadDirectMessages').mockResolvedValue({
        senderIds: ['volunteer-1', 'volunteer-2'],
      })

      await store.fetchUnreadDirectMessages()

      expect(store.unreadDirectMessageSenderIds).toEqual([
        'volunteer-1',
        'volunteer-2',
      ])
      expect(store.hasUnreadDirectMessages).toBe(true)
    })

    it('has no unread messages when no one has sent any', async () => {
      const store = build()
      vi.spyOn(NetworkService, 'getUnreadDirectMessages').mockResolvedValue({
        senderIds: [],
      })

      await store.fetchUnreadDirectMessages()

      expect(store.unreadDirectMessageSenderIds).toEqual([])
      expect(store.hasUnreadDirectMessages).toBe(false)
    })

    it('logs the error and keeps the previous ids if the request fails', async () => {
      const store = build()
      store.setUnreadDirectMessageSenderIds(['volunteer-1'])
      const error = new Error('Network error')
      vi.spyOn(NetworkService, 'getUnreadDirectMessages').mockRejectedValue(
        error
      )
      const noticeError = vi
        .spyOn(LoggerService, 'noticeError')
        .mockImplementation(() => {})

      await store.fetchUnreadDirectMessages()

      expect(noticeError).toHaveBeenCalledWith(error)
      expect(store.unreadDirectMessageSenderIds).toEqual(['volunteer-1'])
    })
  })

  describe('fetchRecapSessionForDms', () => {
    it.each([
      { status: 404, expectedLogCalls: 0 },
      { status: 500, expectedLogCalls: 1 },
    ])(
      'on a $status, clears the recap session and logs $expectedLogCalls time(s)',
      async ({ status, expectedLogCalls }) => {
        const store = build()
        store.setRecapSession({ id: 'old' } as never)
        vi.spyOn(NetworkService, 'getRecapSessionForDms').mockRejectedValue(
          networkErrorFromServer(status, { err: 'x' })
        )
        const noticeError = vi
          .spyOn(LoggerService, 'noticeError')
          .mockImplementation(() => {})

        await store.fetchRecapSessionForDms('session-1')
        await vi.waitFor(() => expect(store.recapSession).toEqual({}))

        expect(noticeError).toHaveBeenCalledTimes(expectedLogCalls)
      }
    )
  })

  describe('addUnreadDirectMessageSender', () => {
    it('adds the sender to the unread list', () => {
      const store = build()

      store.addUnreadDirectMessageSender('volunteer-1')

      expect(store.unreadDirectMessageSenderIds).toEqual(['volunteer-1'])
      expect(store.hasUnreadDirectMessages).toBe(true)
    })

    it('does not add the same sender twice', () => {
      const store = build()
      store.setUnreadDirectMessageSenderIds(['volunteer-1'])

      store.addUnreadDirectMessageSender('volunteer-1')

      expect(store.unreadDirectMessageSenderIds).toEqual(['volunteer-1'])
    })
  })

  describe('setActiveDirectMessagePartnerId', () => {
    it('stores and clears whose chat is open', () => {
      const store = build()

      store.setActiveDirectMessagePartnerId('volunteer-1')
      expect(store.activeDirectMessagePartnerId).toBe('volunteer-1')

      store.setActiveDirectMessagePartnerId(null)
      expect(store.activeDirectMessagePartnerId).toBeNull()
    })
  })

  describe('removeUnreadDirectMessageSender', () => {
    it('removes only that sender from the unread list', () => {
      const store = build()
      store.setUnreadDirectMessageSenderIds(['volunteer-1', 'volunteer-2'])

      store.removeUnreadDirectMessageSender('volunteer-1')

      expect(store.unreadDirectMessageSenderIds).toEqual(['volunteer-2'])
      expect(store.hasUnreadDirectMessages).toBe(true)
    })

    it('has no unread messages once the last sender is removed', () => {
      const store = build()
      store.setUnreadDirectMessageSenderIds(['volunteer-1'])

      store.removeUnreadDirectMessageSender('volunteer-1')

      expect(store.unreadDirectMessageSenderIds).toEqual([])
      expect(store.hasUnreadDirectMessages).toBe(false)
    })

    it('leaves the list alone when the sender is not in it', () => {
      const store = build()
      store.setUnreadDirectMessageSenderIds(['volunteer-1'])

      store.removeUnreadDirectMessageSender('volunteer-2')

      expect(store.unreadDirectMessageSenderIds).toEqual(['volunteer-1'])
    })
  })
})
