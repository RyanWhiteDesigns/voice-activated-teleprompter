import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent,
} from "react"
import { adjustOutlineIndent } from "../../lib/outline-editor"

type OutlineEditorProps = {
  value: string
  style: CSSProperties
  onChange: (value: string) => void
}

const indentationWidth = (prefix: string) =>
  prefix.replace(/\t/g, "    ").length

const splitLine = (line: string) => {
  const prefix = line.match(/^\s*/)?.[0] ?? ""
  return {
    prefix,
    text: line.slice(prefix.length),
    level: Math.ceil(indentationWidth(prefix) / 2),
  }
}

const lineStartIndex = (lines: string[], index: number) =>
  lines.slice(0, index).reduce((total, line) => total + line.length + 1, 0)

const outlinePlaceholder = [
  "- Add your first main point",
  "  - Add a supporting sub-point",
  "- Add your next main point",
].join("\n")

export const OutlineEditor = ({ value, style, onChange }: OutlineEditorProps) => {
  const lines = value.split("\n")
  const rowRefs = useRef(new Map<number, HTMLTextAreaElement>())

  const resizeRows = () => {
    rowRefs.current.forEach(row => {
      row.style.height = "auto"
      row.style.height = `${row.scrollHeight}px`
    })
  }

  useLayoutEffect(resizeRows, [value, style.fontSize, style.lineHeight])

  const focusRow = (index: number, selectionStart: number) => {
    requestAnimationFrame(() => {
      const row = rowRefs.current.get(index)
      row?.focus()
      row?.setSelectionRange(selectionStart, selectionStart)
    })
  }

  const updateLine = (index: number, text: string) => {
    const nextLines = [...lines]
    const { prefix } = splitLine(nextLines[index])
    nextLines[index] = `${prefix}${text}`
    onChange(nextLines.join("\n"))
  }

  const handleTab = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    index: number,
  ) => {
    event.preventDefault()
    const startIndex = lineStartIndex(lines, index)
    const { prefix } = splitLine(lines[index])
    const result = adjustOutlineIndent(
      value,
      startIndex + prefix.length + event.currentTarget.selectionStart,
      startIndex + prefix.length + event.currentTarget.selectionEnd,
      event.shiftKey,
    )
    const nextLine = result.text.split("\n")[index]
    const nextPrefix = splitLine(nextLine).prefix
    const nextSelection = Math.max(
      result.selectionStart - startIndex - nextPrefix.length,
      0,
    )

    onChange(result.text)
    focusRow(index, nextSelection)
  }

  const handleEnter = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    index: number,
  ) => {
    event.preventDefault()
    const row = event.currentTarget
    const { prefix, text } = splitLine(lines[index])
    const before = text.slice(0, row.selectionStart)
    const after = text.slice(row.selectionEnd)
    const marker = text.match(/^(?:[-*+•‣◦▪▫]|\d+[.)])\s+/)?.[0] ?? ""
    const nextLines = [...lines]
    nextLines.splice(index, 1, `${prefix}${before}`, `${prefix}${marker}${after}`)
    onChange(nextLines.join("\n"))
    focusRow(index + 1, marker.length)
  }

  const handleChange = (
    event: ChangeEvent<HTMLTextAreaElement>,
    index: number,
  ) => {
    const nextValue = event.currentTarget.value

    if (!nextValue.includes("\n")) {
      updateLine(index, nextValue)
      return
    }

    const nextLines = [...lines]
    const { prefix } = splitLine(nextLines[index])
    const insertedLines = nextValue.split("\n")
    nextLines.splice(
      index,
      1,
      ...insertedLines.map((line, lineIndex) =>
        lineIndex === 0 ? `${prefix}${line}` : line,
      ),
    )
    onChange(nextLines.join("\n"))
    focusRow(
      index + insertedLines.length - 1,
      insertedLines[insertedLines.length - 1]?.length ?? 0,
    )
  }

  return (
    <div className="content outline-editor" style={style}>
      {lines.map((line, index) => {
        const { text, level } = splitLine(line)

        return (
          <textarea
            key={index}
            ref={row => {
              if (row) rowRefs.current.set(index, row)
              else rowRefs.current.delete(index)
            }}
            className="outline-editor-row"
            aria-label={`Outline bullet ${index + 1}`}
            placeholder={
              lines.length === 1 && !text ? outlinePlaceholder : undefined
            }
            rows={1}
            value={text}
            style={{ paddingLeft: `${level * 1.6}em` }}
            onChange={event => handleChange(event, index)}
            onKeyDown={event => {
              if (event.key === "Tab") handleTab(event, index)
              else if (event.key === "Enter") handleEnter(event, index)
            }}
          />
        )
      })}
    </div>
  )
}
