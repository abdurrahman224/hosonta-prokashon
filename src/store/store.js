import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import dataReducer from '../features/data/dataSlice'
import cartReducer from '../features/cart/cartSlice'
import wishlistReducer from '../features/wishlist/wishlistSlice'
import chatReducer, {
  chatStateSynced,
  expiredTypingPruned,
  typingReceived,
} from '../features/chat/chatSlice'
import { initChatSync } from '../features/chat/chatSync'
import adminDashboardReducer from '../features/dashboard/admin/adminSlice'
import authorDashboardReducer from '../features/dashboard/author/authorSlice'
import employeeDashboardReducer from '../features/dashboard/employee/employeeSlice'
import moderatorDashboardReducer from '../features/dashboard/moderator/moderatorSlice'
import userDashboardReducer from '../features/dashboard/user/userSlice'
import commonDashboardReducer from '../features/dashboard/common/commonSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    data: dataReducer,
    cart: cartReducer,
    wishlist: wishlistReducer,
    chat: chatReducer,
    adminDashboard: adminDashboardReducer,
    authorDashboard: authorDashboardReducer,
    employeeDashboard: employeeDashboardReducer,
    moderatorDashboard: moderatorDashboardReducer,
    userDashboard: userDashboardReducer,
    commonDashboard: commonDashboardReducer,
  },
})

initChatSync(store, {
  onStateSync: chatStateSynced,
  onTypingReceived: typingReceived,
  onPruneTyping: expiredTypingPruned,
})

export default store
