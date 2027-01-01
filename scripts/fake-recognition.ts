/**
 * For `bun run ui --hear 会长,silence,refused`: runs in the page before the app. Each time the app listens,
 * speech recognition understands the next of these texts, and the last one again after that.
 */
export const fakeRecognition = (texts: string): string => `(() => {
  // "eval=heardTexts = ['三百']" changes what comes next
  window.heardTexts = ${JSON.stringify(texts.split(','))}

  class FakeRecognition extends EventTarget {
    start() {
      const text = heardTexts.length > 1 ? heardTexts.shift() : heardTexts[0]
      const tell = (type, data) => {
        const event = Object.assign(new Event(type), data)
        this.dispatchEvent(event)
        this['on' + type]?.(event)
      }
      this.end = () => {
        this.end = null
        tell('end')
      }
      setTimeout(() => {
        if (text === 'refused') {
          this.end = null
          return tell('error', { error: 'service-not-allowed' })
        }
        tell('audiostart')
        setTimeout(() => {
          if (text === 'silence') this.end?.()
          else tell('result', { results: [[{ transcript: text, confidence: 1 }]] })
        }, 200)
      }, 50)
    }
    stop() {
      const end = this.end
      setTimeout(() => end && end === this.end && end(), 0)
    }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeRecognition
})()`
