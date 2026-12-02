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
        if ('err' in res) {
          return errHandler(res.err)
        } else {
          return res.isClean
        }
      },
      (err) => {
        return errHandler(err)
      }
    )
  },
  async checkIfVideoFrameIsClean(formData: FormData) {
    return NetworkService.checkIfVideoFrameIsClean(formData)
  },
}
