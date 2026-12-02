import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import { useAppModalStore } from '@/stores/app/modal'
import { useSubjectsStore } from '@/stores/subjects'
import { getResponseError } from '@/utils/error-utils'
import { showToast } from '@/utils/toast'
import type {
  TeacherClassPublic,
  TeacherClassWithStudentsPublic,
} from '@/types/teachers'
import type { Uuid } from '@/types/shared'

export function useTeacherClass() {
  const route = useRoute()
  const router = useRouter()
  const { topics } = storeToRefs(useSubjectsStore())
  const { show: showAppModal } = useAppModalStore()

  const classData = ref<Partial<TeacherClassPublic>>({})
  const classes = ref<TeacherClassWithStudentsPublic[]>([])
  const error = ref<string>()
  const classId = computed(() => String(route.params.classId))

  async function getClassInfo(id: Uuid) {
    try {
      const {
        data: { teacherClass },
      } = await NetworkService.getTeacherClassById(id)
      if (!teacherClass) throw new Error('Class not found')
      return teacherClass
    } catch (err) {
      showToast(
        getResponseError(err) ??
          'Unable to get class information. Please refresh the page and try again.',
        true
      )
      return null
    }
  }

  /** Resolve to false when the class could not be fetched. */
  async function loadClass() {
    const classInfo = await getClassInfo(classId.value)
    if (classInfo === null) return false
    classData.value = classInfo

    // TODO: Pass teacher classes from parent view instead.
    const {
      data: { teacherClasses },
    } = await NetworkService.getTeacherClasses()
    classes.value = teacherClasses.filter((c) => !c.deactivatedOn)
    return true
  }

  async function updateTeacherClass(
    data: Parameters<typeof NetworkService.updateTeacherClass>[0]
  ) {
    try {
      const {
        data: { updatedClass },
      } = await NetworkService.updateTeacherClass(data)
      classData.value = updatedClass ?? {}
    } catch (err) {
      error.value = getResponseError(err) ?? 'Unable to edit class.'
    }
  }

  async function deactivateTeacherClass(data: { id: Uuid }) {
    try {
      await NetworkService.deactivateTeacherClass(data)
      router.push('/dashboard')
    } catch (err) {
      error.value = getResponseError(err) ?? 'Unable to deactivate class.'
    }
  }

  function openTeacherCodeModal() {
    showAppModal({
      component: 'TeacherClassCodeModal',
      data: {
        code: classData.value.code,
      },
    })
  }

  function openEditClassModal() {
    showAppModal({
      component: 'EditTeacherClassModal',
      data: {
        classInfo: classData.value,
        topics: topics.value,
        updateTeacherClass,
        deactivateTeacherClass,
      },
    })
  }

  return {
    classData,
    classes,
    error,
    classId,
    loadClass,
    updateTeacherClass,
    deactivateTeacherClass,
    openTeacherCodeModal,
    openEditClassModal,
  }
}
