import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './page/HomePage';
import LoginPage from './page/LoginPage';
import UserManagementPage from './page/UserManagementPage';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layout/AdminLayout';
import { useAuthStore } from './stores/authStore';
import './App.css';
import MenuManagementPage from './page/MenuManagementPage';
import TableManagementPage from './page/TableManagementPage';
import ShiftManagementPage from './page/ShiftManagementPage';
import PosPage from './page/PosPage';
import OrderPage from './page/OrderPage';
import KdsPage from './page/KdsPage';
import CashierPage from './page/CashierPage';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import VatManagementPage from './page/VatManagementPage';
import InventoryManagementPage from './page/InventoryManagementPage';
import CustomerManagementPage from './page/CustomerManagementPage';
import SalesReportsPage from './page/SalesReportsPage';
import UserProfilePage from './page/UserProfilePage';
import PrivateRoute from './components/PrivateRoute';

function App() {
  const { token, userInfo } = useAuthStore();

  const getHomeRouteForUser = () => {
    if (!userInfo) return "/login"; // Nếu chưa có thông tin, về login
    if (userInfo.roles.includes('Admin')) return "/dashboard";
    if (userInfo.roles.includes('Bếp')) return "/kds/kitchen";
    if (userInfo.roles.includes('Pha chế')) return "/kds/bar";
    if (userInfo.roles.includes('Thu ngân')) return "/cashier";
    return "/";
  };

  return (
    <BrowserRouter>
      <ToastContainer
        position="top-right" // Vị trí hiển thị
        autoClose={3000}     // Tự động đóng sau 3 giây
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <Routes>
        {/* Nếu đã đăng nhập mà vào /login, tự chuyển về trang chủ */}
        <Route path="/login" element={token ? <Navigate to={getHomeRouteForUser()} replace /> : <LoginPage />} />

        {/* Đây là các route được bảo vệ */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<HomePage />} />
            <Route path="/pos" element={<PosPage />} />
            <Route path="/users" element={<UserManagementPage />} />
            <Route path="/menu" element={<MenuManagementPage />} />
            <Route path="/tables" element={<TableManagementPage />} />
            <Route path="/shifts" element={<ShiftManagementPage />} />
            <Route path="/admin/kds/:station" element={<KdsPage />} />
            <Route path="/admin/vatinvoices" element={<VatManagementPage />} />
            <Route path="/inventory" element={<InventoryManagementPage />} />
            <Route path="/customers" element={<CustomerManagementPage />} />
            <Route path="/reports/sales-history" element={<SalesReportsPage />} />
          </Route>

          <Route path="/" element={<PosPage />} />
          <Route path="/order/:tableId" element={<OrderPage />} />
          {/* <Route path="/kds/:station" element={<KdsPage />} /> */}
          <Route path="/cashier" element={<CashierPage />} />

          <Route path="/" element={<PosPage />} />
          <Route path="/order/:tableId" element={<OrderPage />} />
          <Route path="/cashier" element={<CashierPage />} />
          <Route path="/kds/:station" element={<KdsPage />} />
          <Route path="/profile" element={<PrivateRoute> <UserProfilePage /> </PrivateRoute>} />
        </Route>

        <Route path="*" element={<div>Trang không tồn tại</div>} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
