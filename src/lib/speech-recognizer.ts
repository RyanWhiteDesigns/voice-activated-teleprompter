type SubscriberFunction = (
  final_transcript: string,
  interim_transcript: string,
) => void

export default class SpeechRecognizer {
  private recognizer: SpeechRecognition
  private subscribers: SubscriberFunction[] = []
  private shouldListen: Boolean = false

  constructor() {
    this.recognizer = new webkitSpeechRecognition()

    this.recognizer.lang = "en-US"
    this.recognizer.continuous = true
    this.recognizer.interimResults = true

    this.recognizer.onresult = e => {
      let final_transcript = ""
      let interim_transcript = ""

      for (let i = e.resultIndex; i < e.results.length; ++i) {
        const result = e.results[i]
        const transcript = result[0].transcript

        if (result.isFinal) {
          final_transcript += transcript
        } else {
          interim_transcript += transcript
        }
      }

      for (let subscriber of this.subscribers) {
        subscriber(final_transcript, interim_transcript)
      }
    }

    this.recognizer.onend = () => {
      if (this.shouldListen) {
        this.recognizer.start()
      }
    }
  }

  start(): void {
    this.shouldListen = true

    try {
      this.recognizer.start()
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "InvalidStateError")) {
        throw error
      }
    }
  }

  pause(): void {
    this.shouldListen = false
    this.recognizer.abort()
  }

  stop(): void {
    this.shouldListen = false

    try {
      this.recognizer.stop()
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "InvalidStateError")) {
        throw error
      }
    }
  }

  onresult(subscriber: SubscriberFunction): void {
    this.subscribers.push(subscriber)
  }
}
