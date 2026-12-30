import { useCallback, useState } from 'react'
import { FiX } from 'react-icons/fi'
import Modal from '../ui/Modal'
import promoImage from '../../assets/WhatsAppImage.jpeg'

const DISMISSED_KEY = 'home-promo-dismissed'

function PromoPopup() {
  const [isOpen, setIsOpen] = useState(
    () => !sessionStorage.getItem(DISMISSED_KEY),
  )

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
      overlayClassName="!bg-transparent !px-0 !py-0 !backdrop-blur-none"
      bodyClassName="p-0"
      className="max-h-[90vh] overflow-visible"
    >
      <img
        src={promoImage}
        alt="প্রি-অর্ডার স্পেশাল কম্বো অফার"
        className="block max-h-[90vh] max-w-[90vw] object-contain lg:max-h-[75vh] lg:max-w-[32rem]"
      />
      <button
        type="button"
        onClick={handleClose}
        aria-label="বন্ধ করুন"
        className="absolute right-2 top-2 z-10 rounded-full bg-black/70 p-2 text-white shadow transition hover:bg-black focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <FiX size={20} aria-hidden="true" />
      </button>
    </Modal>
  )
}

export default PromoPopup
