export type OutlineIndentResult = {
  text: string
  selectionStart: number
  selectionEnd: number
}

const indent = "  "

const outdentLine = (line: string) => {
  if (line.startsWith("\t")) return line.slice(1)
  if (line.startsWith(indent)) return line.slice(indent.length)
  if (line.startsWith(" ")) return line.slice(1)
  return line
}

export const adjustOutlineIndent = (
  text: string,
  selectionStart: number,
  selectionEnd: number,
  shouldOutdent: boolean,
): OutlineIndentResult => {
  const lineStart =
    selectionStart === 0 ? 0 : text.lastIndexOf("\n", selectionStart - 1) + 1
  const effectiveSelectionEnd =
    selectionEnd > selectionStart && text[selectionEnd - 1] === "\n"
      ? selectionEnd - 1
      : selectionEnd
  const nextLineBreak = text.indexOf("\n", effectiveSelectionEnd)
  const lineEnd = nextLineBreak === -1 ? text.length : nextLineBreak
  const originalBlock = text.slice(lineStart, lineEnd)
  const lines = originalBlock.split("\n")
  const updatedLines = lines.map(line =>
    shouldOutdent ? outdentLine(line) : `${indent}${line}`,
  )
  const updatedBlock = updatedLines.join("\n")
  const updatedText =
    text.slice(0, lineStart) + updatedBlock + text.slice(lineEnd)

  if (selectionStart !== selectionEnd) {
    return {
      text: updatedText,
      selectionStart: lineStart,
      selectionEnd: lineStart + updatedBlock.length,
    }
  }

  const firstLineDelta = updatedLines[0].length - lines[0].length
  const nextCursorPosition = Math.max(
    lineStart,
    selectionStart + firstLineDelta,
  )

  return {
    text: updatedText,
    selectionStart: nextCursorPosition,
    selectionEnd: nextCursorPosition,
  }
}
