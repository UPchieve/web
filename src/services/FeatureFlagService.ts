import posthog, { type JsonType, type Properties } from 'posthog-js'
import config from '@/config'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import LoggerService from '@/services/LoggerService'
import { pinia } from '@/stores'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import axios from 'axios'
import type { AnalyticPersonPropertiesPublic } from '@upchieve/api-contracts/analytics'

const FIVE_MINUTES_IN_MS = 1000 * 60 * 5

type FeatureFlagInitOptions = {
  id: string
  featureFlags?: Record<string, boolean | string>
  featureFlagPayloads?: Record<string, unknown>
  personProperties?: Partial<AnalyticPersonPropertiesPublic>
  isIdentifiedID?: boolean
}

class FeatureFlagService {
  static async init({
    id,
    featureFlags,
    featureFlagPayloads,
    personProperties,
    isIdentifiedID = false,
  }: FeatureFlagInitOptions) {
    return new Promise<void>((resolve) => {
      posthog.init(config.posthogToken, {
        api_host: 'https://p.upchieve.org',
        ui_host: 'https://app.posthog.com',
        persistence: 'localStorage+cookie',
        async loaded() {
          // PostHog might still have a previous account saved in local storage.
          // Make sure we use the logged in account before reading flags or
          // updating person properties
          if (isIdentifiedID) {
            posthog.identify(id)
          }
          if (personProperties) {
            FeatureFlagService.setPersonProperties(personProperties)
          }

          FeatureFlagService.listenForFlagReload()
          resolve()
        },
        bootstrap: {
          distinctID: id,
          featureFlags,
          // The contract types payloads as unknown; the values are parsed JSON from GET /api-public/feature-flags.
          featureFlagPayloads: featureFlagPayloads as
            | Record<string, JsonType>
            | undefined,
          isIdentifiedID,
        },
        on_xhr_error: (req) => {
          LoggerService.noticeError(
            new Error(
              `PostHog - Bad HTTP status: ${req?.status} ${req?.statusText}`
            )
          )
        },
        session_recording: {
          maskTextSelector: '#ph-no-capture',
        },
      })
    })
  }

  static listenForFlagReload() {
    // posthog can fire this before main.ts calls app.use(pinia), so no active Pinia exists yet
    posthog.onFeatureFlags(() => {
      useFeatureFlagsStore(pinia).updateFlags()
    })
  }

  static pollInterval: ReturnType<typeof setInterval> | null | undefined
  static configureFlagPolling() {
    const isPollingEnabled = posthog.isFeatureEnabled(
      POSTHOG_FEATURE_FLAGS.POLL_FLAGS
    )
    if (isPollingEnabled && !this.pollInterval) {
      this.pollInterval = setInterval(() => {
        posthog.reloadFeatureFlags()
      }, FIVE_MINUTES_IN_MS)
    } else if (!isPollingEnabled && this.pollInterval) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
  }

  static setPersonPropertiesForFlags(props: Properties) {
    posthog.setPersonPropertiesForFlags(props)
  }

  static setPersonProperties(props: Properties) {
    posthog.setPersonProperties(props)
  }

  static isFeatureEnabled(featureFlagKey: string) {
    return posthog.isFeatureEnabled(featureFlagKey)
  }

  static async isFeatureEnabledForUser(featureFlagKey: string, userId: string) {
    try {
      if (!userId) throw new Error('Missing user ID')
      const axiosInstance = axios.create()
      const res = await axiosInstance.post(
        'https://p.upchieve.org/decide?v=3',
        {
          distinct_id: userId,
          api_key: config.posthogToken,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        }
      )

      const featureFlags = res.data.featureFlags

      return {
        isEnabled: featureFlags[featureFlagKey] ?? false,
      }
    } catch (err) {
      LoggerService.noticeError(
        err,
        `Failed to check if feature ${featureFlagKey} is enabled for user ${userId}.`
      )
      return {
        isEnabled: false,
      }
    }
  }

  static getFeatureFlag(featureFlagKey: string) {
    return posthog.getFeatureFlag(featureFlagKey)
  }

  static getFeatureFlagPayload(featureFlagKey: string) {
    return posthog.getFeatureFlagPayload(featureFlagKey)
  }
}

class DevFeatureFlagService {
  static async init(options: FeatureFlagInitOptions) {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.init', options)
    DevFeatureFlagService.configureFlagPolling()
  }

  static pollInterval: ReturnType<typeof setInterval> | null | undefined
  static configureFlagPolling() {
    if (!this.pollInterval) {
      this.pollInterval = setInterval(() => {
        // eslint-disable-next-line no-console
        console.info('Polling PostHog Flags.')
      }, FIVE_MINUTES_IN_MS)
    }
  }

  static setPersonPropertiesForFlags(props: Properties) {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.setPersonPropertiesForFlags', props)
  }

  static setPersonProperties(props: Properties) {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.setPersonProperties', props)
  }

  static isFeatureEnabled(featureFlagKey: string): undefined {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.isFeatureEnabled', featureFlagKey)
  }

  static async isFeatureEnabledForUser(featureFlagKey: string, userId: string) {
    // eslint-disable-next-line no-console
    console.info(
      'FeatureFlagService.isFeatureEnabledForUser',
      featureFlagKey,
      userId
    )

    const { toggleFlags, multivariantFlags } = useFeatureFlagsStore()
    const key = featureFlagKey as POSTHOG_FEATURE_FLAGS
    const flag = Object.hasOwn(toggleFlags, key)
      ? toggleFlags[key]
      : multivariantFlags[key]
    return {
      isEnabled: flag,
    }
  }

  static getFeatureFlag(featureFlagKey: string): undefined {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.getFeatureFlag', featureFlagKey)
  }

  static getFeatureFlagPayload(featureFlagKey: string): undefined {
    // eslint-disable-next-line no-console
    console.info('FeatureFlagService.getFeatureFlagPayload', featureFlagKey)
  }
}

function getFeatureFlagService(): Omit<
  typeof FeatureFlagService,
  'listenForFlagReload'
> {
  switch (config.nodeEnv) {
    case 'development':
    case 'test':
      return DevFeatureFlagService
    case 'test_e2e':
    default:
      return FeatureFlagService
  }
}

const service = getFeatureFlagService()
export default service
