type SubscriberFunction = (
  final_transcript: string,
  interim_transcript: string,
  interim_result_index: number | null,
) => void

export type SpeechRecognitionPhase =
  | "starting"
  | "listening"
  | "restarting"

type PhaseSubscriberFunction = (phase: SpeechRecognitionPhase) => void
type ErrorSubscriberFunction = (error: string) => void

const terminalErrors = new Set([
  "audio-capture",
  "language-not-supported",
  "not-allowed",
  "service-not-allowed",
])

export default class SpeechRecognizer {
  private recognizer: SpeechRecognition
  private subscribers: SubscriberFunction[] = []
  private phaseSubscribers: PhaseSubscriberFunction[] = []
  private errorSubscribers: ErrorSubscriberFunction[] = []
  private shouldListen: Boolean = false
  private restartTimer: number | null = null

  constructor() {
    this.recognizer = new webkitSpeechRecognition()

    this.recognizer.lang = "en-US"
    this.recognizer.continuous = true
    this.recognizer.interimResults = true

    this.recognizer.onstart = () => {
      this.notifyPhase("listening")
    }

    this.recognizer.onresult = e => {
      let final_transcript = ""
      let interim_transcript = ""
      let interim_result_index: number | null = null

      for (let i = e.resultIndex; i < e.results.length; ++i) {
        const result = e.results[i]
        const transcript = result[0].transcript

        if (result.isFinal) {
          final_transcript += transcript
        } else {
          interim_result_index ??= i
          interim_transcript += transcript
        }
      }

      for (let subscriber of this.subscribers) {
        subscriber(
          final_transcript,
          interim_transcript,
          interim_result_index,
        )
      }
    }

    this.recognizer.onerror = event => {
      if (this.shouldListen && event.error !== "aborted") {
        this.errorSubscribers.forEach(subscriber => subscriber(event.error))
        if (terminalErrors.has(event.error)) {
          this.shouldListen = false
          this.clearRestartTimer()
        }
      }
    }

    this.recognizer.onend = () => {
      if (this.shouldListen) {
        this.notifyPhase("restarting")
        this.clearRestartTimer()
        this.restartTimer = window.setTimeout(() => {
          this.restartTimer = null
          if (this.shouldListen) {
            this.startRecognizer()
          }
        }, 300)
      }
    }
  }

  private notifyPhase(phase: SpeechRecognitionPhase): void {
    this.phaseSubscribers.forEach(subscriber => subscriber(phase))
  }

  private clearRestartTimer(): void {
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer)
      this.restartTimer = null
    }
  }

  private startRecognizer(): void {
    try {
      this.recognizer.start()
    } catch (error) {
      if (error instanceof DOMException && error.name === "InvalidStateError") {
        return
      }

      const message = error instanceof Error ? error.message : "unknown-error"
      this.errorSubscribers.forEach(subscriber => subscriber(message))
    }
  }

  start(): void {
    this.shouldListen = true
    this.clearRestartTimer()
    this.notifyPhase("starting")
    this.startRecognizer()
  }

  pause(): void {
    this.shouldListen = false
    this.clearRestartTimer()
    this.recognizer.abort()
  }

  stop(): void {
    this.shouldListen = false
    this.clearRestartTimer()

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

  onphase(subscriber: PhaseSubscriberFunction): void {
    this.phaseSubscribers.push(subscriber)
  }

  onerror(subscriber: ErrorSubscriberFunction): void {
    this.errorSubscribers.push(subscriber)
  }
}
