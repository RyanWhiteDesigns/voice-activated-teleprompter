import { parseSimpleMarkdown } from "../../lib/simple-markdown"

type MarkdownTextProps = {
  text: string
}

export const MarkdownText = ({ text }: MarkdownTextProps) => (
  <>
    {parseSimpleMarkdown(text).map((run, index) => {
      const italicContent = run.italic ? <em>{run.text}</em> : run.text

      return run.bold ? (
        <strong key={index}>{italicContent}</strong>
      ) : (
        <span key={index}>{italicContent}</span>
      )
    })}
  </>
)
