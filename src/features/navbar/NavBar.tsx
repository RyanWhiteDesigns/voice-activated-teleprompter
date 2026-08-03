import { useEffect, useState } from "react"
import { useAppDispatch, useAppSelector } from "../../app/hooks"
import { startTeleprompter, stopTeleprompter } from "../../app/thunks"

import {
  toggleEdit,
  flipHorizontally,
  flipVertically,
  setFontSize,
  setMargin,
  setTextBrightness,
  setLinePosition,
  setMode,
  selectStatus,
  selectMode,
  selectSpeechRecognitionPhase,
  selectSpeechMatchOutcome,
  selectLastSpeechResultAt,
  selectSpeechRecognitionError,
  selectHorizontallyFlipped,
  selectVerticallyFlipped,
  selectFontSize,
  selectMargin,
  selectTextBrightness,
  selectLinePosition,
} from "./navbarSlice"

import {
  resetOutlineIndex,
  resetTranscriptionIndices,
} from "../content/contentSlice"

export const NavBar = () => {
  const dispatch = useAppDispatch()

  const status = useAppSelector(selectStatus)
  const mode = useAppSelector(selectMode)
  const speechRecognitionPhase = useAppSelector(selectSpeechRecognitionPhase)
  const speechMatchOutcome = useAppSelector(selectSpeechMatchOutcome)
  const lastSpeechResultAt = useAppSelector(selectLastSpeechResultAt)
  const speechRecognitionError = useAppSelector(selectSpeechRecognitionError)
  const fontSize = useAppSelector(selectFontSize)
  const margin = useAppSelector(selectMargin)
  const textBrightness = useAppSelector(selectTextBrightness)
  const linePosition = useAppSelector(selectLinePosition)
  const horizontallyFlipped = useAppSelector(selectHorizontallyFlipped)
  const verticallyFlipped = useAppSelector(selectVerticallyFlipped)
  const [currentTime, setCurrentTime] = useState(() => Date.now())

  useEffect(() => {
    if (status !== "started" || mode !== "voice") {
      return
    }

    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [mode, status])

  const recentSpeechResult =
    lastSpeechResultAt !== null && currentTime - lastSpeechResultAt < 3000
  const recognitionHealth = (() => {
    if (status === "paused") {
      return { label: "Paused", tone: "paused" }
    }

    if (speechRecognitionPhase === "error") {
      return { label: "Mic error", tone: "error" }
    }

    if (speechRecognitionPhase === "restarting") {
      return { label: "Reconnecting", tone: "restarting" }
    }

    if (speechRecognitionPhase === "starting") {
      return { label: "Starting", tone: "starting" }
    }

    if (recentSpeechResult && speechMatchOutcome === "unmatched") {
      return { label: "Matching", tone: "matching" }
    }

    if (recentSpeechResult && speechMatchOutcome === "matched") {
      return { label: "Following", tone: "following" }
    }

    return { label: "Listening", tone: "listening" }
  })()

  const toggleFullscreen = async (shouldEnter: boolean) => {
    try {
      if (shouldEnter) {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen({
            navigationUI: "hide",
          })
        }
      } else if (document.fullscreenElement) {
        await document.exitFullscreen()
      }
    } catch {
      // If the browser blocks fullscreen, keep teleprompter controls working.
    }
  }

  const handleStartStop = async () => {
    if (status === "stopped") {
      await toggleFullscreen(true)
      dispatch(startTeleprompter())
      return
    }

    dispatch(stopTeleprompter())
    await toggleFullscreen(false)
  }

  const adjustFontSize = (amount: number) => {
    dispatch(setFontSize(Math.min(Math.max(fontSize + amount, 10), 200)))
  }

  const adjustLinePosition = (amount: number) => {
    dispatch(
      setLinePosition(Math.min(Math.max(linePosition + amount, 10), 80)),
    )
  }

  return (
    <nav
      className="navbar is-black has-text-light is-unselectable"
      role="navigation"
      aria-label="main navigation"
    >
      <div className="navbar-brand">
        <div className="navbar-item">
          <div className="title has-text-grey">Teleprompter</div>
        </div>
      </div>
      <div className="navbar-menu is-active">
        <div className="navbar-end">
          {status === "stopped" ? (
            <>
              <div className="navbar-item mode-switch" role="group" aria-label="Teleprompter mode">
                <button
                  className={`button ${mode === "voice" ? "is-selected" : ""}`}
                  onClick={() => dispatch(setMode("voice"))}
                  aria-pressed={mode === "voice"}
                >
                  Voice
                </button>
                <button
                  className={`button ${mode === "outline" ? "is-selected" : ""}`}
                  onClick={() => dispatch(setMode("outline"))}
                  aria-pressed={mode === "outline"}
                >
                  Outline
                </button>
              </div>
              <div className="navbar-item slider">
                <span>Font size:</span>
                <input
                  type="range"
                  step="5"
                  min="10"
                  max="200"
                  value={fontSize}
                  onChange={e =>
                    dispatch(setFontSize(parseInt(e.currentTarget.value, 10)))
                  }
                />
              </div>
              <div className="navbar-item slider">
                <span>Margin:</span>
                <input
                  type="range"
                  step="10"
                  min="0"
                  max="500"
                  value={margin}
                  onChange={e =>
                    dispatch(setMargin(parseInt(e.currentTarget.value, 10)))
                  }
                />
              </div>
              <div className="navbar-item slider">
                <span>Text brightness:</span>
                <input
                  type="range"
                  step="5"
                  min="0"
                  max="100"
                  value={textBrightness}
                  onChange={e =>
                    dispatch(
                      setTextBrightness(parseInt(e.currentTarget.value, 10)),
                    )
                  }
                />
              </div>
              <div className="navbar-item slider">
                <span>Line position:</span>
                <input
                  type="range"
                  step="5"
                  min="10"
                  max="80"
                  value={linePosition}
                  onChange={e =>
                    dispatch(setLinePosition(parseInt(e.currentTarget.value, 10)))
                  }
                />
              </div>
            </>
          ) : null}

          {status === "started" || status === "paused" ? (
            <>
              {mode === "voice" ? (
                <div
                  className={`navbar-item recognition-health is-${recognitionHealth.tone}`}
                  role="status"
                  aria-live="polite"
                  title={
                    speechRecognitionError
                      ? `Speech recognition: ${speechRecognitionError}`
                      : `Speech recognition: ${recognitionHealth.label.toLowerCase()}`
                  }
                >
                  <span className="recognition-health-dot" aria-hidden="true" />
                  <span>{recognitionHealth.label}</span>
                </div>
              ) : null}
              <div
                className="navbar-item live-adjustments"
                role="group"
                aria-label="Live teleprompter adjustments"
              >
                <div className="live-adjustment">
                  <span className="live-adjustment-label">Text</span>
                  <button
                    className="button live-adjustment-button"
                    disabled={fontSize <= 10}
                    onClick={() => adjustFontSize(-5)}
                    title="Decrease font size"
                    aria-label="Decrease font size"
                  >
                    −
                  </button>
                  <button
                    className="button live-adjustment-button"
                    disabled={fontSize >= 200}
                    onClick={() => adjustFontSize(5)}
                    title="Increase font size"
                    aria-label="Increase font size"
                  >
                    +
                  </button>
                </div>
                <div className="live-adjustment">
                  <span className="live-adjustment-label">Line</span>
                  <button
                    className="button live-adjustment-button"
                    disabled={linePosition <= 10}
                    onClick={() => adjustLinePosition(-5)}
                    title="Move line position up"
                    aria-label="Move line position up"
                  >
                    −
                  </button>
                  <button
                    className="button live-adjustment-button"
                    disabled={linePosition >= 80}
                    onClick={() => adjustLinePosition(5)}
                    title="Move line position down"
                    aria-label="Move line position down"
                  >
                    +
                  </button>
                </div>
              </div>
            </>
          ) : null}

          <div className="buttons navbar-item">
            {status === "stopped" || status === "editing" ? (
              <>
                <button
                  className={`button ${status === "editing" ? "editing" : ""}`}
                  onClick={() => dispatch(toggleEdit())}
                  title="Edit"
                >
                  <span className="icon is-small">
                    <i className="fa-solid fa-pencil" />
                  </span>
                </button>
                <button
                  className={`button ${horizontallyFlipped ? "horizontally-flipped" : ""}`}
                  disabled={status !== "stopped"}
                  onClick={() => dispatch(flipHorizontally())}
                  title="Flip Text Horizontally"
                >
                  <span className="icon is-small">
                    <i className="fa-solid fa-left-right" />
                  </span>
                </button>
                <button
                  className={`button ${verticallyFlipped ? "vertically-flipped" : ""}`}
                  disabled={status !== "stopped"}
                  onClick={() => dispatch(flipVertically())}
                  title="Flip Text Vertically"
                >
                  <span className="icon is-small">
                    <i className="fa-solid fa-up-down" />
                  </span>
                </button>
                <button
                  className="button"
                  disabled={status !== "stopped"}
                  onClick={() =>
                    dispatch(
                      mode === "outline"
                        ? resetOutlineIndex()
                        : resetTranscriptionIndices(),
                    )
                  }
                  title="Restart from the beginning"
                >
                  <span className="icon is-small">
                    <i className="fa-solid fa-arrows-rotate" />
                  </span>
                </button>
              </>
            ) : null}

            <button
              className="button start-stop-button"
              disabled={status === "editing"}
              onClick={() => void handleStartStop()}
              title={
                status === "stopped" || status === "editing" ? "Start" : "Stop"
              }
            >
              <span className="icon is-small">
                <i
                  className={`fa-solid ${status === "stopped" || status === "editing" ? "fa-play" : "fa-stop"}`}
                />
              </span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}
