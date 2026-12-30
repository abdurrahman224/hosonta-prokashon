import watermarkImage from '../assets/hosonta-prokashon-watermark.png'

export const INVOICE_WATERMARK_IMAGE = watermarkImage

export const INVOICE_WATERMARK_CSS = `
.invoice-watermark {
  position: relative;
  isolation: isolate;
}
.invoice-watermark-image {
  position: absolute;
  z-index: -1;
  top: 50%;
  left: 50%;
  width: 210mm;
  height: 210mm;
  max-width: 100%;
  transform: translate(-50%, -50%);
  object-fit: contain;
  opacity: 0.12;
  pointer-events: none;
  user-select: none;
}
`

export const INVOICE_WATERMARK_HTML = `<img class="invoice-watermark-image" src="${watermarkImage}" alt="" aria-hidden="true">`
