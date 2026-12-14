import { beforeEach, describe, expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { IonAlert } from '@ionic/vue'
import RefreshAppAlert from '@/views/RefreshAppAlert.vue'
import * as VersionService from '@/services/VersionService'
import { useAppStore } from '@/stores/app'

const mockVersionService = vi.mocked(VersionService)
const SERVER_VERSION = '1'

beforeEach(() => {
  vi.resetAllMocks()
  useAppStore().version = SERVER_VERSION
  mockVersionService.default.getCurrentServerVersion = vi
    .fn()
    .mockResolvedValue(SERVER_VERSION)
})

const getWrapper = () => mount(RefreshAppAlert)

describe('RefreshAppAlert', () => {
  test('Does not show refresh alert', async () => {
    const wrapper = getWrapper()
    expect(
      wrapper.find('[data-testid="refresh-app-ion-alert"]').exists()
    ).toBeFalsy()
  })

  test('Shows refresh alert for new version', async () => {
    const wrapper = getWrapper()
    expect(
      wrapper.find('[data-testid="refresh-app-ion-alert"]').exists()
    ).toBeFalsy()

    useAppStore().setVersion('2')
    await flushPromises()

    const alert = wrapper.find('[data-testid="refresh-app-ion-alert"]')
    expect(alert.exists()).toBeTruthy()
    const alertProps = wrapper.findComponent(IonAlert).props()
    expect(alertProps.header).toEqual('New version of UPchieve available!')
    expect(alertProps.message).toEqual('Upgrade now to get the latest version.')
    expect(alertProps.buttons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: 'Not now',
        }),
        expect.objectContaining({
          text: 'Upgrade',
        }),
      ])
    )
  })
})
