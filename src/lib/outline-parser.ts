export type OutlineItem = {
  id: number
  text: string
  level: number
}

const bulletPattern = /^(\s*)(?:[-*+•‣◦▪▫]|\d+[.)])\s+(.*)$/

export const parseOutline = (text: string): OutlineItem[] => {
  const items: OutlineItem[] = []
  const indentWidths: number[] = []

  text.split(/\r?\n/).forEach(line => {
    if (!line.trim()) return

    const match = line.match(bulletPattern)
    const indentation = (match?.[1] ?? line.match(/^\s*/)?.[0] ?? "").replace(
      /\t/g,
      "    ",
    ).length
    const textContent = (match?.[2] ?? line.trim()).trim()

    if (!textContent) return

    while (
      indentWidths.length > 0 &&
      indentation < indentWidths[indentWidths.length - 1]
    ) {
      indentWidths.pop()
    }

    if (
      indentation > 0 &&
      (indentWidths.length === 0 ||
        indentation > indentWidths[indentWidths.length - 1])
    ) {
      indentWidths.push(indentation)
    }

    const level = indentation === 0 ? 0 : indentWidths.indexOf(indentation) + 1

    items.push({
      id: items.length,
      text: textContent,
      level: Math.max(level, 0),
    })
  })

  return items
}
