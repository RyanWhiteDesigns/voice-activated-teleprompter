import { type TextElement, tokenize } from "./word-tokenizer"
import { levenshteinDistance } from "./levenshtein"

const MAX_RECOGNIZED_WORDS = 40
const MAX_RECOVERY_START_AHEAD_WORDS = 24
const MAX_START_BEHIND_WORDS = 2

type MatchToken = {
  value: string
  index: number
}

const referenceTokenCache = new WeakMap<TextElement[], MatchToken[]>()

const normalizeText = (value: string) =>
  value
    .toLocaleLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\bwon'?t\b/g, "will not")
    .replace(/\bshan'?t\b/g, "shall not")
    .replace(/\bcan(?:not|'?t)\b/g, "can not")
    .replace(/\b([a-z]+)n'?t\b/g, "$1 not")

const canonicalWords = (value: string) =>
  tokenize(normalizeText(value))
    .filter(element => element.type === "TOKEN")
    .map(element => element.value)

const canonicalReferenceTokens = (elements: TextElement[]) => {
  const cachedTokens = referenceTokenCache.get(elements)

  if (cachedTokens) {
    return cachedTokens
  }

  const tokens: MatchToken[] = []

  for (let position = 0; position < elements.length; position += 1) {
    const element = elements[position]

    if (element.type !== "TOKEN") {
      continue
    }

    const delimiter = elements[position + 1]
    const contractionEnding = elements[position + 2]
    const isContraction =
      delimiter?.type === "DELIMITER" &&
      /^[’']$/.test(delimiter.value) &&
      contractionEnding?.type === "TOKEN"

    if (isContraction) {
      const words = canonicalWords(
        `${element.value}'${contractionEnding.value}`,
      )
      words.forEach(value =>
        tokens.push({ value, index: contractionEnding.index }),
      )
      position += 2
      continue
    }

    canonicalWords(element.value).forEach(value =>
      tokens.push({ value, index: element.index }),
    )
  }

  referenceTokenCache.set(elements, tokens)
  return tokens
}

const similarity = (left: string, right: string) => {
  const longestLength = Math.max(left.length, right.length)

  if (longestLength === 0) {
    return 1
  }

  return 1 - levenshteinDistance(left, right) / longestLength
}

const minimumSimilarity = (recognizedWordCount: number) => {
  if (recognizedWordCount === 1) return 1
  if (recognizedWordCount === 2) return 0.8
  if (recognizedWordCount === 3) return 0.74
  return 0.66
}

// Match only near the current reading position. A low-confidence result is
// intentionally ignored so off-script speech cannot move the teleprompter.
export const computeSpeechRecognitionTokenIndex = (
  recognized: string,
  reference: TextElement[],
  lastRecognizedTokenIndex: number,
): number | null => {
  const recognizedWords = canonicalWords(recognized).slice(-MAX_RECOGNIZED_WORDS)

  if (recognizedWords.length === 0) {
    return null
  }

  const referenceTokens = canonicalReferenceTokens(reference)

  if (referenceTokens.length === 0) {
    return null
  }

  const anchorPosition = Math.max(
    referenceTokens.findIndex(token => token.index >= lastRecognizedTokenIndex),
    0,
  )
  const allowedStartAhead =
    recognizedWords.length === 1
      ? 2
      : recognizedWords.length === 2
        ? 6
        : MAX_RECOVERY_START_AHEAD_WORDS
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
        .map(token => token.value)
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
