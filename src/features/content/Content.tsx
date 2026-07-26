import { useCallback, useEffect, useLayoutEffect, useRef } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"
import {
  setContent,
  setFinalTranscriptIndex,
  setInterimTranscriptIndex,
} from "./contentSlice"

import {
  selectStatus,
  selectHorizontallyFlipped,
  selectVerticallyFlipped,
  selectFontSize,
  selectMargin,
  selectTextBrightness,
  selectLinePosition,
  selectMode,
} from "../navbar/navbarSlice"

import {
  selectRawText,
  selectTextElements,
  selectFinalTranscriptIndex,
  selectInterimTranscriptIndex,
  selectRawOutline,
  selectOutlineItems,
  selectActiveOutlineIndex,
} from "./contentSlice"
import { setActiveOutlineIndex, setOutline } from "./contentSlice"

import {
  pauseTeleprompter,
  resumeTeleprompter,
  startTeleprompter,
  stopTeleprompter,
} from "../../app/thunks"
import {
  findParagraphStart,
  findNextParagraphStart,
  findNextSentenceStart,
  findSentenceStart,
  findPreviousParagraphStart,
  findPreviousSentenceStart,
} from "../../lib/text-navigation"
import { OutlineEditor } from "./OutlineEditor"
import { MarkdownText } from "./MarkdownText"

export const Content = () => {
  const dispatch = useAppDispatch()

  const status = useAppSelector(selectStatus)
  const mode = useAppSelector(selectMode)
  const fontSize = useAppSelector(selectFontSize)
  const margin = useAppSelector(selectMargin)
  const textBrightness = useAppSelector(selectTextBrightness)
  const linePosition = useAppSelector(selectLinePosition)
  const horizontallyFlipped = useAppSelector(selectHorizontallyFlipped)
  const verticallyFlipped = useAppSelector(selectVerticallyFlipped)
  const rawText = useAppSelector(selectRawText)
  const textElements = useAppSelector(selectTextElements)
  const finalTranscriptIndex = useAppSelector(selectFinalTranscriptIndex)
  const interimTranscriptIndex = useAppSelector(selectInterimTranscriptIndex)
  const rawOutline = useAppSelector(selectRawOutline)
  const outlineItems = useAppSelector(selectOutlineItems)
  const activeOutlineIndex = useAppSelector(selectActiveOutlineIndex)

  const style = {
    fontSize: `${fontSize}px`,
    padding: `0 ${margin}px`,
    lineHeight: "1.3",
  }

  const unreadShade = Math.round((textBrightness / 100) * 255)
  const unreadColor = `rgb(${unreadShade} ${unreadShade} ${unreadShade})`
  const finalShade = Math.max(Math.round(unreadShade * 0.3), 25)
  const finalColor = `rgb(${finalShade} ${finalShade} ${finalShade})`
  const interimColor = `rgb(${Math.max(unreadShade, 60)} ${Math.max(
    Math.round(unreadShade * 0.85),
    50,
  )} ${Math.max(Math.round(unreadShade * 0.25), 20)})`

  const containerRef = useRef<null | HTMLDivElement>(null)
  const activeVoiceLineRef = useRef<null | HTMLSpanElement>(null)
  const activeOutlineLineRef = useRef<null | HTMLButtonElement>(null)
  const topSpacerRef = useRef<null | HTMLDivElement>(null)
  const bottomSpacerRef = useRef<null | HTMLDivElement>(null)
  const syncTranscriptPosition = useCallback(
    (nextIndex: number) => {
      dispatch(setFinalTranscriptIndex(nextIndex))
      dispatch(setInterimTranscriptIndex(nextIndex))
    },
    [dispatch],
  )

  useEffect(() => {
    if (mode === "outline") {
      if (!containerRef.current || !activeOutlineLineRef.current) return

      const targetOffset =
        (containerRef.current.clientHeight * linePosition) / 100
      const activeCenter =
        activeOutlineLineRef.current.offsetTop +
        activeOutlineLineRef.current.offsetHeight / 2
      containerRef.current.scrollTo({
        top: Math.max(activeCenter - targetOffset, 0),
        behavior: "smooth",
      })
      return
    }

    if (!containerRef.current) {
      return
    }

    const targetOffset =
      (containerRef.current.clientHeight * linePosition) / 100

    if (activeVoiceLineRef.current) {
      containerRef.current.scrollTo({
        top: Math.max(activeVoiceLineRef.current.offsetTop - targetOffset, 0),
        behavior: "auto",
      })
      return
    }

    containerRef.current.scrollTo({
      top: 0,
      behavior: "auto",
    })
  }, [
    mode,
    activeOutlineIndex,
    interimTranscriptIndex,
    finalTranscriptIndex,
    linePosition,
  ])

  useLayoutEffect(() => {
    if (
      !containerRef.current ||
      !topSpacerRef.current ||
      !bottomSpacerRef.current
    ) {
      return
    }

    const containerHeight = containerRef.current.clientHeight
    const targetOffset = (containerHeight * linePosition) / 100
    topSpacerRef.current.style.height = `${targetOffset}px`
    bottomSpacerRef.current.style.height = `${Math.max(
      containerHeight - targetOffset,
      0,
    )}px`
  }, [
    linePosition,
    textElements.length,
    outlineItems.length,
    fontSize,
    margin,
  ])

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (status === "editing") return

      if (mode === "outline") {
        if (event.code === "Escape") {
          event.preventDefault()
          dispatch(stopTeleprompter())
        } else if (
          event.code === "Space" ||
          event.code === "ArrowDown" ||
          event.code === "ArrowRight"
        ) {
          event.preventDefault()
          if (status === "stopped" && event.code === "Space") {
            dispatch(startTeleprompter())
          } else {
            dispatch(
              setActiveOutlineIndex(
                Math.min(activeOutlineIndex + 1, outlineItems.length - 1),
              ),
            )
          }
        } else if (
          event.code === "ArrowUp" ||
          event.code === "ArrowLeft"
        ) {
          event.preventDefault()
          dispatch(setActiveOutlineIndex(Math.max(activeOutlineIndex - 1, 0)))
        }
        return
      }

      const maxIndex = textElements.length - 1

      if (event.code === "Escape") {
        event.preventDefault()
        dispatch(stopTeleprompter())
      } else if (event.code === "Space") {
        event.preventDefault()
        if (status === "stopped") {
          dispatch(startTeleprompter())
        } else if (status === "started") {
          dispatch(pauseTeleprompter())
        } else if (status === "paused") {
          dispatch(resumeTeleprompter())
        }
      } else if (event.code === "ArrowUp") {
        event.preventDefault()
        const activeIndex = Math.max(finalTranscriptIndex, interimTranscriptIndex)
        const currentParagraphStart = findParagraphStart(
          textElements,
          Math.max(activeIndex, 0),
        )
        syncTranscriptPosition(
          activeIndex === currentParagraphStart
            ? findPreviousParagraphStart(textElements, Math.max(activeIndex, 0))
            : currentParagraphStart,
        )
      } else if (event.code === "ArrowLeft") {
        event.preventDefault()
        const activeIndex = Math.max(finalTranscriptIndex, interimTranscriptIndex)
        const currentSentenceStart = findSentenceStart(
          textElements,
          Math.max(activeIndex, 0),
        )
        syncTranscriptPosition(
          activeIndex === currentSentenceStart
            ? findPreviousSentenceStart(textElements, Math.max(activeIndex, 0))
            : currentSentenceStart,
        )
      } else if (event.code === "ArrowDown") {
        event.preventDefault()
        const activeIndex = Math.max(finalTranscriptIndex, interimTranscriptIndex)
        syncTranscriptPosition(
          Math.min(
            maxIndex,
            findNextParagraphStart(textElements, Math.max(activeIndex, 0)),
          ),
        )
      } else if (event.code === "ArrowRight") {
        event.preventDefault()
        const activeIndex = Math.max(finalTranscriptIndex, interimTranscriptIndex)
        syncTranscriptPosition(
          Math.min(
            maxIndex,
            findNextSentenceStart(textElements, Math.max(activeIndex, 0)),
          ),
        )
      }
    }

    window.addEventListener("keydown", handleKeyPress)
    return () => {
      window.removeEventListener("keydown", handleKeyPress)
    }
  }, [
    activeOutlineIndex,
    dispatch,
    finalTranscriptIndex,
    interimTranscriptIndex,
    mode,
    outlineItems.length,
    status,
    syncTranscriptPosition,
    textElements,
  ])

  return (
    <main className="content-area">
      {mode === "voice" && status === "paused" ? (
        <div className="pause-indicator" role="status" aria-live="polite">
          <strong>Voice tracking paused</strong>
          <span>Press Space to resume</span>
        </div>
      ) : null}
      {status === "editing" ? (
        mode === "outline" ? (
          <OutlineEditor
            style={style}
            value={rawOutline}
            onChange={value => dispatch(setOutline(value))}
          />
        ) : (
          <textarea
            className="content"
            style={style}
            value={rawText}
            placeholder={'Click Edit and paste your script here. Use **bold** and *italics* for emphasis.'}
            onChange={e => dispatch(setContent(e.target.value || ""))}
          />
        )
      ) : (
        <div
          className="content"
          ref={containerRef}
          style={{
            ...style,
            transform: `scale(${horizontallyFlipped ? "-1" : "1"}, ${verticallyFlipped ? "-1" : "1"})`,
          }}
        >
          <div
            aria-hidden="true"
            ref={topSpacerRef}
            style={{ height: 0, flexShrink: 0 }}
          />
          {mode === "outline" ? (
            <div className="outline-list" role="list" aria-label="Outline">
              {outlineItems.map((item, index) => (
                <button
                  key={item.id}
                  ref={
                    index === activeOutlineIndex
                      ? activeOutlineLineRef
                      : undefined
                  }
                  type="button"
                  role="listitem"
                  className={`outline-item ${
                    index === activeOutlineIndex ? "is-active" : ""
                  } ${index < activeOutlineIndex ? "is-complete" : ""}`}
                  style={{
                    paddingLeft: `${item.level * 1.6}em`,
                    color:
                      index === activeOutlineIndex
                        ? unreadColor
                        : index < activeOutlineIndex
                          ? finalColor
                          : `rgb(${Math.max(Math.round(unreadShade * 0.72), 35)} ${Math.max(Math.round(unreadShade * 0.72), 35)} ${Math.max(Math.round(unreadShade * 0.72), 35)})`,
                  }}
                  onClick={() => dispatch(setActiveOutlineIndex(index))}
                >
                  <span className="outline-bullet" aria-hidden="true">
                    {item.level === 0 ? "•" : "◦"}
                  </span>
                  <span>
                    <MarkdownText text={item.text} />
                  </span>
                </button>
              ))}
            </div>
          ) : textElements.map((textElement, index) => {
            const isFinal =
              finalTranscriptIndex >= 0 &&
              textElement.index <= finalTranscriptIndex + 1
            const isInterim =
              !isFinal &&
              interimTranscriptIndex >= 0 &&
              textElement.index <= interimTranscriptIndex + 1
            const activeIndex = Math.max(
              0,
              Math.min(
                Math.max(interimTranscriptIndex, finalTranscriptIndex) + 2,
                textElements.length - 1,
              ),
            )
            const itemProps =
              index === activeIndex ? { ref: activeVoiceLineRef } : {}

            return (
              <span
                key={textElement.index}
                onClick={() => {
                  dispatch(setFinalTranscriptIndex(index - 1))
                  dispatch(setInterimTranscriptIndex(index - 1))
                }}
                className={
                  isFinal
                    ? "final-transcript"
                    : isInterim
                      ? "interim-transcript"
                      : undefined
                }
                style={{
                  color: isFinal
                    ? finalColor
                    : isInterim
                      ? interimColor
                      : unreadColor,
                }}
                {...itemProps}
              >
                {textElement.bold ? (
                  <strong>
                    {textElement.italic ? (
                      <em>{textElement.value}</em>
                    ) : (
                      textElement.value
                    )}
                  </strong>
                ) : textElement.italic ? (
                  <em>{textElement.value}</em>
                ) : (
                  textElement.value
                )}
              </span>
            )
          })}
          <div
            aria-hidden="true"
            ref={bottomSpacerRef}
            style={{ height: 0, flexShrink: 0 }}
          />
        </div>
      )}
    </main>
  )
}
