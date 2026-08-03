import type { AppThunk } from "./store"
import {
  pause,
  reportSpeechRecognitionResult,
  setSpeechRecognitionError,
  setSpeechRecognitionPhase,
  start,
  stop,
} from "../features/navbar/navbarSlice"
import {
  setFinalTranscriptIndex,
  setInterimTranscriptIndex,
} from "../features/content/contentSlice"
import SpeechRecognizer from "../lib/speech-recognizer"
import { computeSpeechRecognitionTokenIndex } from "../lib/speech-matcher"
import { clampBackwardJumpToPreviousSentence } from "../lib/text-navigation"

let speechRecognizer: SpeechRecognizer | null = null

export const startTeleprompter = (): AppThunk => (dispatch, getState) => {
  dispatch(start())

  if (getState().navbar.mode === "outline") {
    return
  }

  speechRecognizer = new SpeechRecognizer()

  speechRecognizer.onphase(phase => {
    dispatch(setSpeechRecognitionPhase(phase))
  })

  speechRecognizer.onerror(error => {
    dispatch(setSpeechRecognitionError(error))
  })

  speechRecognizer.onresult(
    (final_transcript: string, interim_transcript: string) => {
      if (getState().navbar.status !== "started") {
        return
      }

      const {
        textElements,
        finalTranscriptIndex: lastFinalTranscriptIndex,
        interimTranscriptIndex: lastInterimTranscriptIndex,
      } = getState().content

      let finalAnchorIndex = lastFinalTranscriptIndex
      let matchedSpeech = false
      const receivedSpeech =
        final_transcript !== "" || interim_transcript !== ""

      if (final_transcript !== "") {
        const matchedFinalTranscriptIndex = computeSpeechRecognitionTokenIndex(
          final_transcript,
          textElements,
          Math.max(lastFinalTranscriptIndex, 0),
        )
        if (matchedFinalTranscriptIndex !== null) {
          const finalTranscriptIndex = clampBackwardJumpToPreviousSentence(
            textElements,
            lastFinalTranscriptIndex,
            matchedFinalTranscriptIndex,
          )
          dispatch(setFinalTranscriptIndex(finalTranscriptIndex))
          finalAnchorIndex = finalTranscriptIndex
          matchedSpeech = true
        }
      }

      if (interim_transcript !== "") {
        const matchedInterimTranscriptIndex = computeSpeechRecognitionTokenIndex(
          interim_transcript,
          textElements,
          Math.max(finalAnchorIndex, lastInterimTranscriptIndex, 0),
        )
        if (matchedInterimTranscriptIndex !== null) {
          const interimTranscriptIndex = clampBackwardJumpToPreviousSentence(
            textElements,
            lastFinalTranscriptIndex,
            matchedInterimTranscriptIndex,
          )
          dispatch(setInterimTranscriptIndex(interimTranscriptIndex))
          matchedSpeech = true
        }
      }

      if (receivedSpeech) {
        dispatch(
          reportSpeechRecognitionResult({
            matched: matchedSpeech,
            receivedAt: Date.now(),
          }),
        )
      }
    },
  )

  speechRecognizer.start()
}

export const pauseTeleprompter = (): AppThunk => dispatch => {
  dispatch(pause())
  speechRecognizer?.pause()
}

export const resumeTeleprompter = (): AppThunk => dispatch => {
  if (speechRecognizer === null) {
    dispatch(startTeleprompter())
    return
  }

  dispatch(start())
  speechRecognizer.start()
}

export const stopTeleprompter = (): AppThunk => dispatch => {
  if (speechRecognizer !== null) {
    speechRecognizer.stop()
    speechRecognizer = null
  }

  dispatch(stop())
}
