import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import dataReducer from '../features/data/dataSlice'
import cartReducer from '../features/cart/cartSlice'
import { startCartSync } from '../features/cart/cartSync'
import wishlistReducer from '../features/wishlist/wishlistSlice'
import adminDashboardReducer from '../features/dashboard/admin/adminSlice'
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
    adminDashboard: adminDashboardReducer,
    employeeDashboard: employeeDashboardReducer,
    moderatorDashboard: moderatorDashboardReducer,
    userDashboard: userDashboardReducer,
    commonDashboard: commonDashboardReducer,
  },
})

startCartSync(store)

export default store
