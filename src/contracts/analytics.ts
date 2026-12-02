import type { JsonType } from 'posthog-js'
import type { AnalyticPersonPropertiesPublic } from '@/types/analytics'

export type FeatureFlagResponse =
  | {
      id: string
      featureFlags: Record<string, string | boolean>
      featureFlagPayloads: Record<string, JsonType>
      personProperties: Partial<AnalyticPersonPropertiesPublic>
      isIdentifiedID?: boolean
    }
  | {
      id: string
      isIdentifiedID?: boolean
    }
