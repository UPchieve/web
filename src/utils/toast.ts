import { toastController } from '@ionic/vue'
import { secondsInMs } from '@/utils/time-utils'

export async function showToast(message: string, isError?: boolean) {
  const toast = await toastController.create({
    message,
    color: isError ? 'danger' : 'dark',
    duration: secondsInMs(5),
    position: 'bottom',
  })
  await toast.present()
}
