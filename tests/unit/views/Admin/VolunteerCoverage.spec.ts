import VolunteerCoverage from '@/views/Admin/VolunteerCoverage.vue'
import UserService from '@/services/UserService'
import type { SubjectWithTopicPublic } from '@/types/subjects'
import type { AvailabilityAggregation } from '@/types/volunteers'
import { useSubjectsStore } from '@/stores/subjects'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const FormSelectStub = defineComponent({
  emits: ['update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'subject-select',
        onClick: () => emit('update:modelValue', 'calculus'),
      })
  },
})

function availability(table: number[][]): AvailabilityAggregation {
  return {
    daysOfWeek: ['Sunday', 'Monday', 'Tuesday'],
    timesOfDay: ['12a', '1a'],
    table,
    min: Math.min(...table.flat()),
    max: Math.max(...table.flat()),
  }
}

function subject(name: string, id: number): SubjectWithTopicPublic {
  return {
    name,
    id,
    displayOrder: id,
    displayName: name,
    active: true,
    topicId: 1,
    topicName: 'math',
    topicDisplayName: 'Math',
    topicDashboardOrder: 1,
    isComputedUnlock: false,
  }
}

async function mountPage() {
  const wrapper = mount(VolunteerCoverage, {
    global: { stubs: { FormSelect: FormSelectStub } },
  })
  await flushPromises()
  return wrapper
}

describe('VolunteerCoverage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSubjectsStore().$patch({
      subjects: {
        algebraOne: subject('algebraOne', 1),
        calculus: subject('calculus', 2),
      },
    })
  })

  it('loads the default subject and flattens the table into cells', async () => {
    const getAvailability = vi
      .spyOn(UserService, 'getVolunteersAvailability')
      .mockResolvedValue(
        availability([
          [0, 1, 2],
          [3, 4, 5],
        ])
      )
    const wrapper = await mountPage()

    expect(getAvailability).toHaveBeenCalledWith('algebraOne')
    expect(wrapper.findAll('[data-testid="coverage-cell"]')).toHaveLength(6)
  })

  it('reloads when another subject is selected', async () => {
    const getAvailability = vi
      .spyOn(UserService, 'getVolunteersAvailability')
      .mockResolvedValue(availability([[0, 1, 2]]))
    const wrapper = await mountPage()

    await wrapper.get('[data-testid="subject-select"]').trigger('click')
    await flushPromises()

    expect(getAvailability).toHaveBeenLastCalledWith('calculus')
  })

  it.each([
    ['less-than-input', 'less-than-hours', '3', '3hrs', '1.79%'],
    ['greater-than-input', 'greater-than-hours', '3', '2hrs', '1.19%'],
  ])(
    'counts the hours matching the %s threshold',
    async (input, metric, value, hours, percent) => {
      vi.spyOn(UserService, 'getVolunteersAvailability').mockResolvedValue(
        availability([
          [0, 1, 2],
          [3, 4, 5],
        ])
      )
      const wrapper = await mountPage()
      expect(wrapper.get(`[data-testid="${metric}"]`).text()).toContain('0hrs')

      await wrapper.get(`[data-testid="${input}"]`).setValue(value)

      const text = wrapper.get(`[data-testid="${metric}"]`).text()
      expect(text).toContain(hours)
      expect(text).toContain(percent)
    }
  )

  it.each([
    ['', '', ['255, 0, 0', '255, 0, 0', '255, 0, 0']],
    ['2', '', ['255, 255, 0', '255, 255, 0', '255, 0, 0']],
    ['', '0', ['255, 0, 0', '0, 255, 0', '0, 255, 0']],
    ['2', '0', ['255, 255, 0', '255, 0, 255', '0, 255, 0']],
  ])(
    'colors cells for less than %j and greater than %j',
    async (less, greater, colors) => {
      vi.spyOn(UserService, 'getVolunteersAvailability').mockResolvedValue(
        availability([[0, 1, 2]])
      )
      const wrapper = await mountPage()
      if (less)
        await wrapper.get('[data-testid="less-than-input"]').setValue(less)
      if (greater)
        await wrapper
          .get('[data-testid="greater-than-input"]')
          .setValue(greater)

      const cells = wrapper
        .findAll('[data-testid="coverage-cell"]')
        .map((cell) => cell.attributes('style'))
      colors.forEach((color, i) =>
        expect(cells[i]).toContain(`--rgb: ${color}`)
      )
    }
  )
})
