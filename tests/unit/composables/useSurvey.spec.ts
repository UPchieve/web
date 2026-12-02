import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import AnalyticsService from '@/services/AnalyticsService'
import FeatureFlagService from '@/services/FeatureFlagService'
import { SURVEY_TYPES } from '@/services/SurveyService'
import { useSurvey } from '@/composables/useSurvey'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useUserStore } from '@/stores/user'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'
import type { ImpactStudyCampaign } from '@/types'

const campaign = (id: string): ImpactStudyCampaign => ({
  id,
  surveyId: 7,
  viewCount: 1,
  maxViewCount: 3,
  createdAt: '2026-11-01T00:00:00.000Z',
})

beforeEach(() => {
  vi.spyOn(NetworkService, 'submitSurvey').mockResolvedValue()
  vi.spyOn(NetworkService, 'upsertImpactStudyCampaign').mockResolvedValue({})
  vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
  vi.spyOn(
    FeatureFlagService,
    'setPersonPropertiesForFlags'
  ).mockImplementation(() => {})
})

describe('useSurvey', () => {
  it('keeps the other impact study campaigns when a survey is submitted', async () => {
    useUserStore().addToUser({ id: 'student-1' })
    vi.spyOn(FeatureFlagService, 'getFeatureFlagPayload').mockImplementation(
      (flag) =>
        flag === POSTHOG_FEATURE_FLAGS.IMPACT_STUDY_SURVEY
          ? { campaignId: 'campaign-a' }
          : undefined
    )
    useFeatureFlagsStore().updateFlags()
    useProductFlagsStore().setImpactStudyCampaigns({
      'campaign-a': campaign('campaign-a'),
      'campaign-b': campaign('campaign-b'),
    })
    const app = createApp({})
    const survey = app.runWithContext(() =>
      useSurvey({
        surveyType: SURVEY_TYPES.IMPACT_STUDY,
        initialSurvey: { survey: [], surveyId: 7, surveyTypeId: 2 },
      })
    )
    await survey.initializeSurvey()

    await survey.handleSurveySubmit()

    const campaigns = useProductFlagsStore().flags.impactStudyCampaigns
    expect(Object.keys(campaigns ?? {}).sort()).toEqual([
      'campaign-a',
      'campaign-b',
    ])
    expect(campaigns?.['campaign-b']).toEqual(campaign('campaign-b'))
    expect(campaigns?.['campaign-a']?.submittedAt).toBeDefined()
  })

  it.each([
    [
      'the server message',
      networkErrorFromServer(500, { err: 'Survey not found' }),
      'Survey not found',
    ],
    [
      'the error message when there is no response',
      networkFailure(),
      'Network Error',
    ],
  ])('rejects initializeSurvey with %s', async (_label, failure, text) => {
    vi.spyOn(NetworkService, 'getSurveyById').mockRejectedValue(failure)
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    const app = createApp({})
    const survey = app.runWithContext(() =>
      useSurvey({ surveyType: SURVEY_TYPES.POSTSESSION, surveyId: 7 })
    )

    await expect(survey.initializeSurvey()).rejects.toThrow(text)

    expect(survey.error.value).toBe(text)
    expect(LoggerService.noticeError).toHaveBeenCalledWith(text)
  })
})
