import type { AppThunk } from "./store"
import { pause, start, stop } from "../features/navbar/navbarSlice"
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

  speechRecognizer.onresult(
    (final_transcript: string, interim_transcript: string) => {
      if (getState().navbar.status !== "started") {
        return
      }

      const {
        textElements,
        finalTranscriptIndex: lastFinalTranscriptIndex,
      } = getState().content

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
        }
      }

      if (interim_transcript !== "") {
        const matchedInterimTranscriptIndex = computeSpeechRecognitionTokenIndex(
          interim_transcript,
          textElements,
          Math.max(lastFinalTranscriptIndex, 0),
        )
        if (matchedInterimTranscriptIndex !== null) {
          const interimTranscriptIndex = clampBackwardJumpToPreviousSentence(
            textElements,
            lastFinalTranscriptIndex,
            matchedInterimTranscriptIndex,
          )
          dispatch(setInterimTranscriptIndex(interimTranscriptIndex))
        }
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
