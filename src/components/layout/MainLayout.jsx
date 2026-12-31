import { Outlet } from 'react-router-dom'
import Footer from './Footer'
import Navbar from './Navbar'
import { PageTransition } from '../common/Motion'
import SEO from '../common/SEO'
import AddedToCartModal from '../cart/AddedToCartModal'
import LiveChatWidget from '../chat/LiveChatWidget'
import PromoPopup from './PromoPopup'
import { FEATURES } from '../../config/features'
import { useCart } from '../../features/cart/useCart'

function MainLayout() {
  const { lastAdded, closeLastAdded } = useCart()
  return (
    <div className="public-site flex min-h-screen flex-col">
      <a href="#main-content" className="sr-only fixed left-4 top-4 z-[130] rounded-md bg-primary px-4 py-2 font-semibold text-dark focus:not-sr-only">
        মূল কনটেন্টে যান
      </a>
      <Navbar />
      <SEO />
      <PromoPopup />
      <main id="main-content" tabIndex="-1" className="flex-1 outline-none">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
        <AddedToCartModal
          isOpen={Boolean(lastAdded)}
          item={lastAdded}
          onClose={closeLastAdded}
        />
      <Footer />
      {FEATURES.messaging && <LiveChatWidget />}
    </div>
  )
}

export default MainLayout
