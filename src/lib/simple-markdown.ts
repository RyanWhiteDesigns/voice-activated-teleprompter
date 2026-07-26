import { type TextElement, tokenize } from "./word-tokenizer"

export type MarkdownRun = {
  text: string
  bold: boolean
  italic: boolean
}

const markers = [
  { value: "***", bold: true, italic: true },
  { value: "___", bold: true, italic: true },
  { value: "**", bold: true, italic: false },
  { value: "__", bold: true, italic: false },
  { value: "*", bold: false, italic: true },
  { value: "_", bold: false, italic: true },
]

const isWordCharacter = (value: string | undefined) =>
  value !== undefined && /[\p{L}\p{N}_]/u.test(value)

const hasValidBoundary = (
  text: string,
  marker: string,
  openingIndex: number,
  closingIndex: number,
) => {
  const contentStart = openingIndex + marker.length
  const beforeOpening = text[openingIndex - 1]
  const afterOpening = text[contentStart]
  const beforeClosing = text[closingIndex - 1]
  const afterClosing = text[closingIndex + marker.length]

  if (
    contentStart >= closingIndex ||
    /\s/.test(afterOpening) ||
    /\s/.test(beforeClosing)
  ) {
    return false
  }

  if (
    marker.includes("_") &&
    (isWordCharacter(beforeOpening) || isWordCharacter(afterClosing))
  ) {
    return false
  }

  return true
}

const findClosingMarker = (
  text: string,
  marker: string,
  openingIndex: number,
) => {
  let closingIndex = text.indexOf(marker, openingIndex + marker.length)

  while (closingIndex !== -1) {
    if (hasValidBoundary(text, marker, openingIndex, closingIndex)) {
      return closingIndex
    }

    closingIndex = text.indexOf(marker, closingIndex + marker.length)
  }

  return -1
}

const findOpeningMarker = (text: string, index: number) =>
  markers.find(candidate => text.startsWith(candidate.value, index))

export const parseSimpleMarkdown = (text: string): MarkdownRun[] => {
  const runs: MarkdownRun[] = []
  let plainTextStart = 0
  let index = 0

  while (index < text.length) {
    const marker = findOpeningMarker(text, index)

    if (!marker) {
      index += 1
      continue
    }

    const closingIndex = findClosingMarker(text, marker.value, index)

    if (closingIndex === -1) {
      index += marker.value.length
      continue
    }

    if (plainTextStart < index) {
      runs.push({
        text: text.slice(plainTextStart, index),
        bold: false,
        italic: false,
      })
    }

    runs.push({
      text: text.slice(index + marker.value.length, closingIndex),
      bold: marker.bold,
      italic: marker.italic,
    })

    index = closingIndex + marker.value.length
    plainTextStart = index
  }

  if (plainTextStart < text.length) {
    runs.push({
      text: text.slice(plainTextStart),
      bold: false,
      italic: false,
    })
  }

  return runs
}

export const tokenizeSimpleMarkdown = (text: string): TextElement[] => {
  let nextIndex = 0

  return parseSimpleMarkdown(text).flatMap(run =>
    tokenize(run.text).map(element => ({
      ...element,
      index: nextIndex++,
      bold: run.bold,
      italic: run.italic,
    })),
  )
}
