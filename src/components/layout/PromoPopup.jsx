import { useCallback, useEffect, useState } from 'react'
import { FiX } from 'react-icons/fi'
import Modal from '../ui/Modal'
import promoImage from '../../assets/WhatsAppImage.jpeg'

const DISMISSED_KEY = 'home-promo-dismissed'

function PromoPopup() {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (sessionStorage.getItem(DISMISSED_KEY)) return undefined

    const timeoutId = window.setTimeout(() => setIsOpen(true), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [])

  const handleClose = useCallback(() => {
    sessionStorage.setItem(DISMISSED_KEY, 'true')
    setIsOpen(false)
  }, [])

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      ariaLabel="প্রি-অর্ডার অফার"
      size="2xl"
      showCloseButton={false}
      transparent
      overlayClassName="!bg-black/60 !px-0 !py-0 !backdrop-blur-none"
      bodyClassName="!p-0"
      className="max-h-[78dvh] overflow-visible"
    >
      <img
        src={promoImage}
        alt="প্রি-অর্ডার স্পেশাল কম্বো অফার"
        className="block max-h-[80dvh] max-w-[90vw] rounded-xl object-contain lg:max-h-[75dvh] lg:max-w-[32rem]"
      />
      <button
        type="button"
        onClick={handleClose}
        aria-label="বন্ধ করুন"
        className="absolute right-[-0.5rem] top-[-0.5rem] z-10 rounded-full bg-white p-2 text-gray-800 shadow transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <FiX size={20} aria-hidden="true" />
      </button>
    </Modal>
  )
}

export default PromoPopup
