declare module 'jscanify' {
  export class jscanify {
    constructor();
    extractPaper(image: HTMLCanvasElement | HTMLImageElement, width: number, height: number): HTMLCanvasElement;
  }
}