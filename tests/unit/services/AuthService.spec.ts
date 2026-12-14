import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NetworkService from '@/services/NetworkService'
import AuthService, { handleLogout } from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import type { AuthPayload } from '@/contracts/auth'
import { socket } from '@/socket'
import { useUserStore } from '@/stores/user'
import { useSessionStore } from '@/stores/session'

describe('AuthService', () => {
  const testLoginCreds = {
    email: 'testemail@gmail.com',
    password: 'testAbc123!',
  }

  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('login', () => {
    it.each([
      ['test@test.com', ''],
      ['test@test.com', undefined],
      ['test@test.com', null],
      [undefined, 'Pass'],
      [null, 'Pass'],
    ])(
      'Should reject if email (%s) or password (%s) are missing',
      async (email, password) => {
        await expect(() =>
          AuthService.login({ email, password } as AuthPayload)
        ).rejects.toEqual('Invalid login form submission')
      }
    )

    it('Should throw an error if it does not get login data back from the server call', async () => {
      NetworkService.login = vi.fn().mockResolvedValue({
        err: 'Something went wrong',
      })
      await expect(AuthService.login(testLoginCreds)).rejects.toThrow(
        'No user returned from auth service'
      )
    })
  })

  describe('logout', () => {
    function logoutContext() {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [],
      })
      vi.spyOn(router, 'push').mockResolvedValue(undefined)
      return { router }
    }

    beforeEach(() => {
      vi.spyOn(AnalyticsService, 'reset').mockImplementation(() => {})
      vi.spyOn(LoggerService, 'reset').mockImplementation(() => {})
      vi.spyOn(socket, 'disconnect').mockImplementation(() => socket)
      useUserStore().setUser({ id: 'user-1' })
      useSessionStore().setSession({ id: 'session-1' })
    })

    it('clears local state and uses the default logout route', async () => {
      vi.spyOn(NetworkService, 'logout').mockResolvedValue({
        msg: 'You have been logged out!',
      })
      const context = logoutContext()
      await AuthService.logout(context)
      expect(NetworkService.logout).toHaveBeenCalledOnce()
      expect(useUserStore().user).toEqual({})
      expect(useSessionStore().session).toEqual({})
      expect(AnalyticsService.reset).toHaveBeenCalledOnce()
      expect(LoggerService.reset).toHaveBeenCalledOnce()
      expect(socket.disconnect).toHaveBeenCalledOnce()
      expect(context.router.push).toHaveBeenCalledWith('/logout')
    })

    it('still cleans up and redirects when the logout request fails', async () => {
      const error = new Error('Request failed')
      vi.spyOn(NetworkService, 'logout').mockRejectedValue(error)
      const context = logoutContext()
      await expect(AuthService.logout(context, '/join-class/abc')).rejects.toBe(
        error
      )
      expect(useUserStore().user).toEqual({})
      expect(useSessionStore().session).toEqual({})
      expect(socket.disconnect).toHaveBeenCalledOnce()
      expect(context.router.push).toHaveBeenCalledWith('/join-class/abc')
    })

    it('can clean up after account deletion without requesting logout', async () => {
      vi.spyOn(NetworkService, 'logout')
      const context = logoutContext()
      await handleLogout(context, '/logout?deleted=true')
      expect(NetworkService.logout).not.toHaveBeenCalled()
      expect(context.router.push).toHaveBeenCalledWith('/logout?deleted=true')
    })
  })
})
