import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import NetworkService, {
  getNTHSGroupActions,
  isNetworkError,
} from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { dayjs } from '@/utils/time-utils'
import {
  clearNTHSApplicationDraft,
  hasDismissedNTHSRenewalHandoff,
  hasSeenNTHSApplicationPage,
  setDismissedNTHSRenewalHandoff,
  setSeenNTHSApplicationPage,
} from '@/services/BrowserStorageService'
import { renewalStartYear } from '@/services/NTHSRenewalService'
import { nthsDestination } from '@/views/NTHS/nths-route-helpers'
import type {
  AffiliationStatus,
  NTHSAcceptanceReason,
  NTHSCandidateApplicationStatus as NTHSCandidateApplicationStatusType,
  NTHSGroupAction,
  NTHSGroupWithMemberInfoPublic,
  NTHSGroupWithRenewalPublic,
  NTHSRenewalCommitments,
  NTHSRenewalPublic,
} from '@/services/NTHSGroupService'
import type {
  NTHSChecklistItemStatus,
  NTHSChecklistPublic,
  UpdateNTHSChecklistItemProgressResponse,
} from '@upchieve/api-contracts/nths-checklist'

// Only the groups fetch includes `renewal`; groups set after create or join do not.
type NTHSGroupInStore = NTHSGroupWithMemberInfoPublic &
  Partial<Pick<NTHSGroupWithRenewalPublic, 'renewal'>>

export const useNthsStore = defineStore('nths', () => {
  const NTHSGroups = ref<NTHSGroupInStore[]>([])
  // Temporary handoff across the coach-mode transition, not a saved agreement.
  const pendingInviteAgreement = ref<{
    userId: string
    inviteCode: string
  } | null>(null)
  const pendingStudentInvite = ref<{
    userId: string
    inviteCode: string
    grade?: string
    secondaryEmail?: string
    hadDetails: boolean
    agreed: boolean
    error?: string
    errorCode?: string
  } | null>(null)
  const NTHSGroupActions = ref<
    Record<
      string,
      {
        status: 'loading' | 'loaded' | 'error'
        actions: NTHSGroupAction[]
      }
    >
  >({})
  const groupActionVersions: Record<string, number> = {}

  function setNTHSGroupActions(groupId: string, actions: NTHSGroupAction[]) {
    groupActionVersions[groupId] = (groupActionVersions[groupId] ?? 0) + 1
    NTHSGroupActions.value[groupId] = { status: 'loaded', actions }
  }

  async function fetchNTHSGroupActions(groupId: string) {
    const version = (groupActionVersions[groupId] ?? 0) + 1
    groupActionVersions[groupId] = version
    NTHSGroupActions.value[groupId] = {
      status: 'loading',
      actions: NTHSGroupActions.value[groupId]?.actions ?? [],
    }
    try {
      const { groupActions } = await getNTHSGroupActions(groupId)
      if (groupActionVersions[groupId] === version) {
        NTHSGroupActions.value[groupId] = {
          status: 'loaded',
          actions: groupActions,
        }
      }
    } catch (error) {
      if (groupActionVersions[groupId] === version) {
        NTHSGroupActions.value[groupId] = { status: 'error', actions: [] }
      }
      throw error
    }
  }

  function addNTHSGroupAction(groupId: string, action: NTHSGroupAction) {
    const actions = NTHSGroupActions.value[groupId]?.actions ?? []
    setNTHSGroupActions(groupId, [...actions, action])
  }
  const NTHSChecklistData = ref<NTHSChecklistPublic | null>(null)
  const NTHSCandidateApplicationStatus = ref<
    NTHSCandidateApplicationStatusType | undefined
  >(undefined)
  const approvalExpiresAt = ref<string | null>(null)
  const approvalDeadline = computed(() =>
    approvalExpiresAt.value
      ? dayjs(approvalExpiresAt.value).format('MMMM D')
      : null
  )
  const canApplyForNTHSPresident = ref(false)
  const NTHSApplicationIneligibilityReasons = ref<string[]>([])

  // Views like NTHSCreateGroupView set NTHS state without going through
  // fetchNthsData, so the attribute can lag by a page load. Gleap sends each
  // outbound message once, so the nudge still retires on time.
  function syncNTHSStatusToGleap() {
    const destination = nthsDestination()
    const userId = useUserStore().user?.id
    if (!userId) return

    const groups = NTHSGroups.value ?? []
    const customData = {
      ...(destination ? { nthsStatus: destination } : {}),
      isNthsMember: groups.length > 0,
      isNthsAdmin: groups.some(
        (group) => group.memberInfo.roleName === 'admin'
      ),
      isNthsPresident: groups.some(
        (group) => group.memberInfo.title === 'President'
      ),
    }
    // every signed-in user runs this, not just coaches
    AnalyticsService.setContactCustomData(userId, customData)
  }

  function setNTHSGroups(groups: NTHSGroupInStore[]) {
    NTHSGroups.value = groups
  }
  function setNTHSChecklist(checklist: NTHSChecklistPublic) {
    NTHSChecklistData.value = checklist
  }
  function setNTHSChecklistItemProgress({
    itemKey,
    status,
  }: UpdateNTHSChecklistItemProgressResponse) {
    const item = NTHSChecklistData.value?.sections
      .flatMap((section) => section.items)
      .find((item) => item.key === itemKey)
    if (item) {
      item.status = status
    }
  }
  function setNTHSGroupName({
    groupId,
    groupName,
  }: {
    groupId: string
    groupName: string
  }) {
    const group = NTHSGroups.value.find((g) => g.groupInfo.id === groupId)
    if (group) {
      const updatedGroupInfo = {
        ...group.groupInfo,
        name: groupName,
      }
      const updatedGroup = { ...group, groupInfo: { ...updatedGroupInfo } }
      NTHSGroups.value = [updatedGroup]
    }
  }
  function setNTHSGroupSchoolAffiliationStatus({
    groupId,
    schoolAffiliationStatus,
  }: {
    groupId: string
    schoolAffiliationStatus: AffiliationStatus | null
  }) {
    const group = NTHSGroups.value.find((g) => g.groupInfo.id === groupId)
    if (group) {
      group.schoolAffiliationStatus = schoolAffiliationStatus
    }
  }
  function setNTHSGroupRenewal({
    groupId,
    renewal,
  }: {
    groupId: string
    renewal: NTHSRenewalPublic
  }) {
    const group = NTHSGroups.value.find((g) => g.groupInfo.id === groupId)
    if (group) {
      group.renewal = renewal
    }
  }
  function setNTHSCandidateApplicationStatus(
    status: NTHSCandidateApplicationStatusType | undefined
  ) {
    NTHSCandidateApplicationStatus.value = status
  }
  function setApprovalExpiresAt(expiresAt: string | null) {
    approvalExpiresAt.value = expiresAt
  }
  function setCanApplyForNTHSPresident(isEligible: boolean) {
    canApplyForNTHSPresident.value = isEligible
  }
  function setNTHSApplicationIneligibilityReasons(reasons: string[]) {
    NTHSApplicationIneligibilityReasons.value = reasons
  }

  async function refreshNTHSGroups() {
    const results = await NetworkService.getNTHSGroupsForUser()
    setNTHSGroups(results.groups)
    setNTHSCandidateApplicationStatus(results.candidateApplicationStatus)
    setApprovalExpiresAt(results.approvalExpiresAt ?? null)
    if (results.candidateApplicationStatus) {
      clearNTHSApplicationDraft(useUserStore().user?.id)
    }
    return results.groups
  }
  async function fetchNthsData() {
    const groups = await refreshNTHSGroups()

    const eligibility = await NetworkService.getNTHSApplicationEligibility()
    setCanApplyForNTHSPresident(eligibility.eligible)
    setNTHSApplicationIneligibilityReasons(eligibility.reasons)

    syncNTHSStatusToGleap()
    return groups
  }
  async function acceptNTHSRenewalPresidency({
    groupId,
    commitments,
    reason,
  }: {
    groupId: string
    commitments?: NTHSRenewalCommitments
    reason?: NTHSAcceptanceReason
  }) {
    const { renewal, outcome, groupActions } =
      await NetworkService.acceptNTHSRenewalPresidency(groupId, {
        commitments,
        reason,
      })
    setNTHSGroupRenewal({ groupId, renewal })
    if (outcome === 'accepted') {
      const group = NTHSGroups.value.find((g) => g.groupInfo.id === groupId)
      if (group?.memberInfo) {
        group.memberInfo.roleName = 'admin'
        group.memberInfo.title = 'President'
      }
    }
    if (groupActions) setNTHSGroupActions(groupId, groupActions)
    return outcome
  }
  async function fetchNTHSChecklist(groupId: string) {
    let checklist: NTHSChecklistPublic
    try {
      const response = await NetworkService.getNTHSChecklist(groupId)
      checklist = response.checklist
    } catch (error) {
      AnalyticsService.captureEvent(EVENTS.NTHS_CHECKLIST_LOAD_FAILED, {
        groupId,
        httpStatus: isNetworkError(error) ? error.status : undefined,
      })
      throw error
    }
    setNTHSChecklist(checklist)
    return checklist
  }
  async function updateNTHSChecklistItemProgress({
    groupId,
    itemKey,
    status,
  }: {
    groupId: string
    itemKey: string
    status: NTHSChecklistItemStatus
  }) {
    const checklist = NTHSChecklistData.value
    const section = checklist?.sections.find(({ items }) =>
      items.some(({ key }) => key === itemKey)
    )
    const item = section?.items.find(({ key }) => key === itemKey)
    const previousStatus = item?.status
    const eventProperties = {
      groupId,
      sectionId: section?.id,
      sectionTitle: section?.title,
      sectionOrder: section?.order,
      itemKey,
      itemTitle: item?.title,
      itemOrder: item?.order,
      previousStatus,
    }
    let progress: UpdateNTHSChecklistItemProgressResponse
    try {
      progress = await NetworkService.updateNTHSChecklistItemProgress(
        groupId,
        itemKey,
        { status }
      )
    } catch (error) {
      AnalyticsService.captureEvent(EVENTS.NTHS_CHECKLIST_ITEM_UPDATE_FAILED, {
        ...eventProperties,
        attemptedStatus: status,
      })
      throw error
    }
    setNTHSChecklistItemProgress(progress)
    AnalyticsService.captureEvent(EVENTS.NTHS_CHECKLIST_ITEM_UPDATED, {
      ...eventProperties,
      status: progress.status,
    })
    return progress
  }

  const memberRole = computed(() =>
    NTHSGroups.value.length ? NTHSGroups.value[0].memberInfo?.roleName : null
  )
  const hasAdminRole = computed(() => memberRole.value === 'admin')
  const isGroupMemberOnly = computed(
    () => !hasAdminRole.value && NTHSGroups.value.length > 0
  )
  // localStorage is not reactive, and may refuse writes, so dismissals made this
  // session are also kept here.
  const handoffDismissedThisSession = ref(new Set<string>())
  function handoffKey(groupId: string) {
    const group = NTHSGroups.value.find((g) => g.groupInfo.id === groupId)
    if (!group?.renewal) return undefined
    const userId = useUserStore().user?.id
    const year = renewalStartYear(group.renewal.closesOn)
    return { userId, year, sessionKey: `${userId}:${groupId}:${year}` }
  }

  function isRenewalHandoffDismissed(groupId: string): boolean {
    const key = handoffKey(groupId)
    if (!key) return false
    return (
      handoffDismissedThisSession.value.has(key.sessionKey) ||
      hasDismissedNTHSRenewalHandoff(key.userId, groupId, key.year)
    )
  }

  function dismissRenewalHandoff(groupId: string) {
    const key = handoffKey(groupId)
    if (!key) return
    handoffDismissedThisSession.value.add(key.sessionKey)
    setDismissedNTHSRenewalHandoff(key.userId, groupId, key.year)
  }

  // Keyed by user, like the handoff set above, because sign-out keeps this store.
  const applicationPageSeenThisSession = ref(new Set<string>())
  const hasSeenApplicationPage = computed(() => {
    const userId = useUserStore().user?.id
    if (!userId) return false
    return (
      applicationPageSeenThisSession.value.has(userId) ||
      hasSeenNTHSApplicationPage(userId)
    )
  })
  function markApplicationPageSeen() {
    const userId = useUserStore().user?.id
    if (!userId) return
    applicationPageSeenThisSession.value.add(userId)
    setSeenNTHSApplicationPage(userId)
  }

  const renewalDotPrompt = computed(() => {
    const group = NTHSGroups.value[0]
    const prompt = group?.renewal?.prompt
    if (
      prompt === 'handoff-banner' &&
      isRenewalHandoffDismissed(group.groupInfo.id)
    )
      return undefined
    return prompt
  })

  return {
    NTHSGroups,
    pendingInviteAgreement,
    pendingStudentInvite,
    NTHSGroupActions,
    NTHSChecklistData,
    NTHSCandidateApplicationStatus,
    approvalExpiresAt,
    approvalDeadline,
    canApplyForNTHSPresident,
    NTHSApplicationIneligibilityReasons,
    setNTHSGroups,
    setNTHSGroupActions,
    fetchNTHSGroupActions,
    addNTHSGroupAction,
    setNTHSGroupName,
    setNTHSGroupSchoolAffiliationStatus,
    setNTHSGroupRenewal,
    isRenewalHandoffDismissed,
    dismissRenewalHandoff,
    setNTHSCandidateApplicationStatus,
    refreshNTHSGroups,
    fetchNthsData,
    acceptNTHSRenewalPresidency,
    fetchNTHSChecklist,
    updateNTHSChecklistItemProgress,
    hasAdminRole,
    isGroupMemberOnly,
    renewalDotPrompt,
    hasSeenApplicationPage,
    markApplicationPageSeen,
  }
})
