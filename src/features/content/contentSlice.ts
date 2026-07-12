import type { PayloadAction } from "@reduxjs/toolkit"
import { createAppSlice } from "../../app/createAppSlice"
import { type TextElement, tokenize } from "../../lib/word-tokenizer"
import { type OutlineItem, parseOutline } from "../../lib/outline-parser"
import { setMode, toggleEdit } from "../navbar/navbarSlice"

export interface ContentSliceState {
  rawText: string
  textElements: TextElement[]
  finalTranscriptIndex: number
  interimTranscriptIndex: number
  rawOutline: string
  outlineItems: OutlineItem[]
  activeOutlineIndex: number
}

const initialText = 'Click on the "Edit" button and paste your content here...'

const initialState: ContentSliceState = {
  rawText: initialText,
  textElements: tokenize(initialText),
  finalTranscriptIndex: -1,
  interimTranscriptIndex: -1,
  rawOutline: [
    "- Add your first main point",
    "  - Add a supporting sub-point",
    "- Add your next main point",
  ].join("\n"),
  outlineItems: parseOutline(
    "- Add your first main point\n  - Add a supporting sub-point\n- Add your next main point",
  ),
  activeOutlineIndex: 0,
}

export const contentSlice = createAppSlice({
  name: "content",

  // `createSlice` will infer the state type from the `initialState` argument
  initialState,

  // The `reducers` field lets us define reducers and generate associated actions
  reducers: create => ({
    setContent: create.reducer((state, action: PayloadAction<string>) => {
      state.rawText = action.payload
      state.finalTranscriptIndex = -1
      state.interimTranscriptIndex = -1
    }),

    setOutline: create.reducer((state, action: PayloadAction<string>) => {
      state.rawOutline = action.payload
      state.activeOutlineIndex = 0
    }),

    setActiveOutlineIndex: create.reducer(
      (state, action: PayloadAction<number>) => {
        const maxIndex = Math.max(state.outlineItems.length - 1, 0)
        state.activeOutlineIndex = Math.min(
          Math.max(action.payload, 0),
          maxIndex,
        )
      },
    ),

    resetOutlineIndex: create.reducer(state => {
      state.activeOutlineIndex = 0
    }),

    setFinalTranscriptIndex: create.reducer(
      (state, action: PayloadAction<number>) => {
        state.finalTranscriptIndex = action.payload
      },
    ),

    setInterimTranscriptIndex: create.reducer(
      (state, action: PayloadAction<number>) => {
        state.interimTranscriptIndex = action.payload
      },
    ),

    resetTranscriptionIndices: create.reducer(state => {
      state.finalTranscriptIndex = -1
      state.interimTranscriptIndex = -1
    }),
  }),

  extraReducers: builder => {
    builder.addCase(toggleEdit, state => {
      state.textElements = tokenize(state.rawText)
      state.outlineItems = parseOutline(state.rawOutline)
      state.activeOutlineIndex = Math.min(
        state.activeOutlineIndex,
        Math.max(state.outlineItems.length - 1, 0),
      )
    })
    builder.addCase(setMode, state => {
      state.textElements = tokenize(state.rawText)
      state.outlineItems = parseOutline(state.rawOutline)
    })
  },

  selectors: {
    selectRawText: state => state.rawText,
    selectTextElements: state => state.textElements,
    selectFinalTranscriptIndex: state => state.finalTranscriptIndex,
    selectInterimTranscriptIndex: state => state.interimTranscriptIndex,
    selectRawOutline: state => state.rawOutline,
    selectOutlineItems: state => state.outlineItems,
    selectActiveOutlineIndex: state => state.activeOutlineIndex,
  },
})

export const {
  setContent,
  setFinalTranscriptIndex,
  setInterimTranscriptIndex,
  resetTranscriptionIndices,
  setOutline,
  setActiveOutlineIndex,
  resetOutlineIndex,
} = contentSlice.actions

export const {
  selectRawText,
  selectTextElements,
  selectFinalTranscriptIndex,
  selectInterimTranscriptIndex,
  selectRawOutline,
  selectOutlineItems,
  selectActiveOutlineIndex,
} = contentSlice.selectors
