type Rectangle = { x: number; y: number; width: number; height: number }

export type ZwibblerContext = {
  joinSharedSession(sessionId: string, create: boolean): Promise<void>
  leaveSharedSession(): Promise<void>
  destroy(): void
  on(event: 'connected', handler: () => void): void
  getDocumentProperty(name: string): unknown
  setZoom(zoom: string): void
  setConfig(name: string, value: boolean): void
  getAllNodes(): number[]
  getBoundingRectangle(nodes: number[]): Rectangle
  setViewRectangle(rectangle: Rectangle): void
  usePanTool(): void
  setPaperSize(width: number, height: number): void
}

export type ZwibblerGlobal = {
  create(
    containerId: string,
    options: {
      showToolbar: boolean
      showColourPanel: boolean
      collaborationServer: string
      readOnly: boolean
    }
  ): ZwibblerContext
}
