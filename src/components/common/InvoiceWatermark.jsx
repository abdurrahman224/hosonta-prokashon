import { INVOICE_WATERMARK_IMAGE } from '../../utils/invoiceWatermark'

const style = {
  position: 'absolute',
  zIndex: -1,
  top: '50%',
  left: '50%',
  width: '210mm',
  height: '210mm',
  maxWidth: '100%',
  transform: 'translate(-50%, -50%)',
  objectFit: 'contain',
  opacity: 0.12,
  pointerEvents: 'none',
  userSelect: 'none',
}

function InvoiceWatermark() {
  return (
    <img
      src={INVOICE_WATERMARK_IMAGE}
      alt=""
      aria-hidden="true"
      style={style}
    />
  )
}

export default InvoiceWatermark
