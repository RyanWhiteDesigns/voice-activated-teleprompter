import { type TextElement, tokenize } from "./word-tokenizer"
import { levenshteinDistance } from "./levenshtein"

const MAX_RECOGNIZED_WORDS = 40
const MAX_START_AHEAD_WORDS = 8
const MAX_START_BEHIND_WORDS = 2

const normalize = (value: string) => value.toLocaleLowerCase().trim()

const similarity = (left: string, right: string) => {
  const longestLength = Math.max(left.length, right.length)

  if (longestLength === 0) {
    return 1
  }

  return 1 - levenshteinDistance(left, right) / longestLength
}

const minimumSimilarity = (recognizedWordCount: number) => {
  if (recognizedWordCount === 1) return 1
  if (recognizedWordCount === 2) return 0.82
  return 0.68
}

// Match only near the current reading position. A low-confidence result is
// intentionally ignored so off-script speech cannot move the teleprompter.
export const computeSpeechRecognitionTokenIndex = (
  recognized: string,
  reference: TextElement[],
  lastRecognizedTokenIndex: number,
): number | null => {
  const recognizedWords = tokenize(recognized)
    .filter(element => element.type === "TOKEN")
    .slice(-MAX_RECOGNIZED_WORDS)
    .map(element => normalize(element.value))

  if (recognizedWords.length === 0) {
    return null
  }

  const referenceTokens = reference.filter(element => element.type === "TOKEN")

  if (referenceTokens.length === 0) {
    return null
  }

  const anchorPosition = Math.max(
    referenceTokens.findIndex(token => token.index >= lastRecognizedTokenIndex),
    0,
  )
  const allowedStartAhead =
    recognizedWords.length <= 2
      ? Math.min(recognizedWords.length + 1, MAX_START_AHEAD_WORDS)
      : MAX_START_AHEAD_WORDS
  const firstStart = Math.max(anchorPosition - MAX_START_BEHIND_WORDS, 0)
  const lastStart = Math.min(
    anchorPosition + allowedStartAhead,
    referenceTokens.length - 1,
  )
  const comparisonString = recognizedWords.join(" ")
  const minimumCandidateLength = Math.max(recognizedWords.length - 2, 1)
  const maximumCandidateLength = recognizedWords.length + 2
  let bestMatch: { score: number; endIndex: number; start: number } | null = null

  for (let start = firstStart; start <= lastStart; start += 1) {
    for (
      let length = minimumCandidateLength;
      length <= maximumCandidateLength;
      length += 1
    ) {
      const candidateTokens = referenceTokens.slice(start, start + length)

      if (candidateTokens.length !== length) {
        break
      }

      const candidateString = candidateTokens
        .map(token => normalize(token.value))
        .join(" ")
      const score = similarity(comparisonString, candidateString)
      const endIndex = candidateTokens[candidateTokens.length - 1].index

      if (
        bestMatch === null ||
        score > bestMatch.score ||
        (score === bestMatch.score && start < bestMatch.start)
      ) {
        bestMatch = { score, endIndex, start }
      }
    }
  }

  if (
    bestMatch === null ||
    bestMatch.score < minimumSimilarity(recognizedWords.length)
  ) {
    return null
  }

  return bestMatch.endIndex
}
