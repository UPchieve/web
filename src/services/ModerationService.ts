import NetworkService from './NetworkService'
import LoggerService from '@/services/LoggerService'

export type CheckMessageRequest = {
  message: string
  sessionId: string
  source: string
}

export default {
  async checkIfMessageIsClean(data: CheckMessageRequest) {
    function errHandler(err: unknown): never {
      LoggerService.noticeError('Failed to moderate message', { error: err })
      throw new Error('Failed to moderate message')
    }

    return NetworkService.checkIfMessageIsClean({
      message: data.message,
      sessionId: data.sessionId,
      source: data.source,
    }).then(
      (res) => {
        if ('err' in res.data) {
          return errHandler(res.data.err)
        } else {
          return res.data.isClean
        }
      },
      (err) => {
        return errHandler(err)
      }
    )
  },
  async checkIfVideoFrameIsClean(formData: FormData) {
    const res = await NetworkService.checkIfVideoFrameIsClean(formData)
    return res.data
  },
}
