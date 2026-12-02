import type { UpchieveTrainingCourse } from '@/views/TrainingCourseView/types'

import { useUserStore } from '@/stores/user'

export function isTrainingComplete(): boolean {
  const userStore = useUserStore()
  return (
    userStore.hasCompletedVolunteerTraining ||
    userStore.hasCertification(undefined as unknown as string)
  )
}

export function getTrainingProgress(
  trainingCourseDefinition: UpchieveTrainingCourse | null,
  completedMaterials: string[]
): number {
  if (isTrainingComplete()) {
    return 100
  }
  if (!trainingCourseDefinition) return 0

  const requiredCerts: string[] =
    trainingCourseDefinition.requiredCertifications ?? []
  const requiredMaterials: string[] = trainingCourseDefinition.modules.reduce(
    (acc, module) => {
      acc.push(
        ...module.materials
          .filter((mat) => mat.isRequired)
          .map((mat) => mat.materialKey)
      )
      return acc
    },
    [] as string[]
  )
  const totalSteps = requiredCerts.length + requiredMaterials.length
  const userStore = useUserStore()
  const completedCerts = requiredCerts.filter((cert) =>
    userStore.hasCertification(cert)
  )
  return Math.floor(
    ((completedCerts.length + completedMaterials.length) / totalSteps) * 100.0
  )
}
