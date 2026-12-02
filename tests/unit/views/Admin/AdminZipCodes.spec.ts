import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import AdminZipCodes from '@/views/Admin/AdminZipCodes.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'

let wrapper: VueWrapper
let adminGetZipCodes: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  adminGetZipCodes = vi.spyOn(NetworkService, 'adminGetZipCodes')
  adminGetZipCodes.mockResolvedValue({
    zipCode: {
      zipCode: '10001',
      medianIncome: 90000,
      cbsaIncome: 95000,
      stateIncome: 85000,
      isEligible: true,
    },
  })
  wrapper = mount(AdminZipCodes, { attachTo: document.body })
})

afterEach(() => {
  wrapper.unmount()
  vi.restoreAllMocks()
})

const input = () => wrapper.get('#zip-code')
const searchButton = () => wrapper.get('button')

it.each([
  { query: '', disabled: true },
  { query: '1000', disabled: true },
  { query: '100012', disabled: true },
  { query: '10001', disabled: false },
])(
  'search button disabled for "$query": $disabled',
  async ({ query, disabled }) => {
    await input().setValue(query)
    expect(searchButton().attributes('disabled') !== undefined).toBe(disabled)
  }
)

it.each([
  ['click the button', () => searchButton().trigger('click')],
  [
    'press Enter in the input',
    () => input().trigger('keydown', { key: 'Enter' }),
  ],
])('shows the zip code when the user will %s', async (_name, search) => {
  await input().setValue('10001')
  await search()
  await flushPromises()
  expect(adminGetZipCodes).toHaveBeenCalledWith('10001')
  expect(wrapper.text()).toContain('90000')
})

it('ignores other keys', async () => {
  await input().setValue('10001')
  await input().trigger('keydown', { key: 'a' })
  expect(adminGetZipCodes).not.toHaveBeenCalled()
})

it('shows an error and clears the result when the lookup fails', async () => {
  await input().setValue('10001')
  await searchButton().trigger('click')
  await flushPromises()
  adminGetZipCodes.mockRejectedValue(networkErrorFromServer(500, { err: 'x' }))
  await searchButton().trigger('click')
  await flushPromises()
  expect(wrapper.text()).not.toContain('Median Income')
  expect(wrapper.text()).toContain('Unable to find a matching zip code')
})
