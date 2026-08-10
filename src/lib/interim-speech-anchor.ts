export class InterimSpeechAnchor {
  private resultIndex: number | null = null
  private anchorIndex = 0
  private hasActiveSegment = false

  getAnchor(
    resultIndex: number | null,
    finalIndex: number,
    interimIndex: number,
  ): number {
    if (!this.hasActiveSegment || this.resultIndex !== resultIndex) {
      this.resultIndex = resultIndex
      this.anchorIndex = Math.max(finalIndex, interimIndex, 0)
      this.hasActiveSegment = true
    }

    return this.anchorIndex
  }

  reset(): void {
    this.resultIndex = null
    this.anchorIndex = 0
    this.hasActiveSegment = false
  }
}
