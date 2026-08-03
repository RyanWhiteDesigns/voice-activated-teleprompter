import type { PayloadAction } from "@reduxjs/toolkit"
import { createAppSlice } from "../../app/createAppSlice"

export interface NavBarSliceState {
  status: "editing" | "started" | "paused" | "stopped"
  mode: "voice" | "outline"
  speechRecognitionPhase:
    | "idle"
    | "starting"
    | "listening"
    | "restarting"
    | "error"
  speechMatchOutcome: "matched" | "unmatched" | null
  lastSpeechResultAt: number | null
  speechRecognitionError: string | null
  horizontallyFlipped: boolean
  verticallyFlipped: boolean
  fontSize: number
  margin: number
  textBrightness: number
  linePosition: number
}

const initialState: NavBarSliceState = {
  status: "stopped",
  mode: "voice",
  speechRecognitionPhase: "idle",
  speechMatchOutcome: null,
  lastSpeechResultAt: null,
  speechRecognitionError: null,
  horizontallyFlipped: false,
  verticallyFlipped: false,
  fontSize: 45,
  margin: 150,
  textBrightness: 35,
  linePosition: 45,
}

export const navbarSlice = createAppSlice({
  name: "navbar",
  initialState,
  reducers: create => ({
    setMode: create.reducer(
      (state, action: PayloadAction<"voice" | "outline">) => {
        state.mode = action.payload
        state.status = "stopped"
      },
    ),

    toggleEdit: create.reducer(state => {
      state.status = state.status === "editing" ? "stopped" : "editing"
    }),

    start: create.reducer(state => {
      state.status = "started"
    }),

    pause: create.reducer(state => {
      state.status = "paused"
    }),

    stop: create.reducer(state => {
      state.status = "stopped"
      state.speechRecognitionPhase = "idle"
      state.speechMatchOutcome = null
      state.lastSpeechResultAt = null
      state.speechRecognitionError = null
    }),

    setSpeechRecognitionPhase: create.reducer(
      (
        state,
        action: PayloadAction<"starting" | "listening" | "restarting">,
      ) => {
        state.speechRecognitionPhase = action.payload
        if (action.payload === "starting" || action.payload === "restarting") {
          state.speechMatchOutcome = null
          state.lastSpeechResultAt = null
        }
        if (action.payload === "listening") {
          state.speechRecognitionError = null
        }
      },
    ),

    reportSpeechRecognitionResult: create.reducer(
      (
        state,
        action: PayloadAction<{ matched: boolean; receivedAt: number }>,
      ) => {
        state.speechRecognitionPhase = "listening"
        state.speechMatchOutcome = action.payload.matched
          ? "matched"
          : "unmatched"
        state.lastSpeechResultAt = action.payload.receivedAt
        state.speechRecognitionError = null
      },
    ),

    setSpeechRecognitionError: create.reducer(
      (state, action: PayloadAction<string>) => {
        state.speechRecognitionPhase = "error"
        state.speechRecognitionError = action.payload
      },
    ),

    flipHorizontally: create.reducer(state => {
      state.horizontallyFlipped = !state.horizontallyFlipped
    }),

    flipVertically: create.reducer(state => {
      state.verticallyFlipped = !state.verticallyFlipped
    }),

    setFontSize: create.reducer((state, action: PayloadAction<number>) => {
      state.fontSize = action.payload
    }),

    setMargin: create.reducer((state, action: PayloadAction<number>) => {
      state.margin = action.payload
    }),

    setTextBrightness: create.reducer(
      (state, action: PayloadAction<number>) => {
        state.textBrightness = action.payload
      },
    ),

    setLinePosition: create.reducer((state, action: PayloadAction<number>) => {
      state.linePosition = action.payload
    }),
  }),

  selectors: {
    selectStatus: state => state.status,
    selectMode: state => state.mode,
    selectSpeechRecognitionPhase: state => state.speechRecognitionPhase,
    selectSpeechMatchOutcome: state => state.speechMatchOutcome,
    selectLastSpeechResultAt: state => state.lastSpeechResultAt,
    selectSpeechRecognitionError: state => state.speechRecognitionError,
    selectFontSize: state => state.fontSize,
    selectMargin: state => state.margin,
    selectHorizontallyFlipped: state => state.horizontallyFlipped,
    selectVerticallyFlipped: state => state.verticallyFlipped,
    selectTextBrightness: state => state.textBrightness,
    selectLinePosition: state => state.linePosition,
  },
})

export const {
  setMode,
  toggleEdit,
  start,
  pause,
  stop,
  setSpeechRecognitionPhase,
  reportSpeechRecognitionResult,
  setSpeechRecognitionError,
  flipHorizontally,
  flipVertically,
  setFontSize,
  setMargin,
  setTextBrightness,
  setLinePosition,
} = navbarSlice.actions

export const {
  selectStatus,
  selectMode,
  selectSpeechRecognitionPhase,
  selectSpeechMatchOutcome,
  selectLastSpeechResultAt,
  selectSpeechRecognitionError,
  selectFontSize,
  selectMargin,
  selectHorizontallyFlipped,
  selectVerticallyFlipped,
  selectTextBrightness,
  selectLinePosition,
} = navbarSlice.selectors
