/// <reference types="vite/client" />

declare module '*?url' {
  const src: string;
  export default src;
}

export interface PdfApi {
  openPdf: () => Promise<{ path: string; name: string; data: Uint8Array } | null>;
  openPdfMultiple: () => Promise<{ path: string; name: string; data: Uint8Array }[]>;
  savePdf: (defaultName: string, data: Uint8Array) => Promise<string | null>;
  overwritePdf: (filePath: string, data: Uint8Array) => Promise<boolean>;
}

declare global {
  interface Window {
    api: PdfApi;
  }
}
