import { computed } from 'vue'
import { useUserStore } from '@/stores/user'
import ModalService from '@/services/ModalService'
import type { GroupMember } from '@/services/NTHSGroupService'
import { useNthsStore } from '@/stores/nths'

export function useChapterContext() {
  const userStore = useUserStore()
  const nths = useNthsStore()
  const group = computed(() => nths.NTHSGroups?.[0])
  const groupId = computed(() => group.value?.groupInfo?.id)
  const currentUserId = computed(() => userStore.user.id)
  const referralCode = computed(() => userStore.user.referralCode)

  // The members list is refused to gated members, so the self member comes from the store.
  function leaveChapter() {
    if (!groupId.value) return
    ModalService.showLeaveTeamModal({
      isRemovingSelf: true,
      memberToRemove: {
        userId: currentUserId.value,
        nthsGroupId: groupId.value,
      } as GroupMember,
    })
  }

  return { group, groupId, currentUserId, referralCode, leaveChapter }
}
