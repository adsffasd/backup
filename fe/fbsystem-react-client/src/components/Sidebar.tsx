import { Nav } from 'react-bootstrap';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import axiosInstance from '../api/axiosInstance';

const Sidebar = () => {
  const { clearToken, userInfo } = useAuthStore(); // Lấy userInfo

  // Kiểm tra vai trò
  const isAdmin = userInfo?.roles.includes('Admin') ?? false;
  const isManager = userInfo?.roles.includes('Quản lý') ?? false;

  const handleLogout = async () => {
    try {
      if (isManager || userInfo?.roles.includes('Nhân viên') || userInfo?.roles.includes('Bếp') || userInfo?.roles.includes('Pha chế')) {
         await axiosInstance.post('/api/account/clock-out');
      }
    } catch (err) {
      console.error("Lỗi khi clock-out lúc đăng xuất:", err);
    } finally {
      clearToken();
      window.location.href = '/login'; // Chuyển về login
    }
  };

  return (
    <div className="d-flex flex-column vh-100 p-3 bg-dark text-white">
      <a href="/" className="d-flex align-items-center mb-3 mb-md-0 me-md-auto text-white text-decoration-none">
        <span className="fs-4">Windy Gaming</span>
      </a>
      <hr />
      <Nav variant="pills" className="flex-column mb-auto">
        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/dashboard" className="nav-link text-white">
              <i className="bi bi-house-door me-2"></i>
              Dashboard
            </NavLink>
          </Nav.Item>
        )}
        {isManager && (
          <Nav.Item>
            <NavLink to="/pos" className="nav-link text-white">
              <i className="bi bi-grid-3x3-gap me-2"></i>
              Sơ đồ Bàn (POS)
            </NavLink>
          </Nav.Item>
        )}

        {/* Quản lý Nhân viên: CHỈ Admin thấy */}
        {isAdmin && (
          <Nav.Item>
            <NavLink to="/users" className="nav-link text-white">
              <i className="bi bi-people me-2"></i>
              Quản lý Nhân viên
            </NavLink>
          </Nav.Item>
        )}

        {/* Quản lý Thực đơn: CHỈ Admin thấy */}
        {isAdmin && (
          <Nav.Item>
            <NavLink to="/menu" className="nav-link text-white">
              <i className="bi bi-journal-text me-2"></i>
              Quản lý Thực đơn
            </NavLink>
          </Nav.Item>
        )}

        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/inventory" className="nav-link text-white">
              <i className="bi bi-box-seam me-2"></i>
              Quản lý Kho
            </NavLink>
          </Nav.Item>
        )}
        
        {/* Quản lý Bàn: Cả Admin và Quản lý đều thấy */}
        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/tables" className="nav-link text-white">
              <i className="bi bi-table me-2"></i>
              Quản lý Bàn
            </NavLink>
          </Nav.Item>
        )}

        {/* Quản lý Ca làm: CHỈ Admin thấy */}
        {isAdmin && (
          <Nav.Item>
            <NavLink to="/shifts" className="nav-link text-white">
              <i className="bi bi-clock-history me-2"></i>
              Quản lý Ca làm
            </NavLink>
          </Nav.Item>
        )}

        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/customers" className="nav-link text-white">
              <i className="bi bi-person-lines-fill me-2"></i>
              Quản lý Khách hàng
            </NavLink>
          </Nav.Item>
        )}

        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/admin/vatinvoices" className="nav-link text-white">
              <i className="bi bi-receipt-cutoff me-2"></i>
              Quản lý Hóa đơn VAT
            </NavLink>
          </Nav.Item>
        )}

        {(isAdmin || isManager) && (
          <Nav.Item>
            <NavLink to="/reports/sales-history" className="nav-link text-white">
              <i className="bi bi-graph-up me-2"></i>
              Báo cáo Doanh thu
            </NavLink>
          </Nav.Item>
        )}

        {/* Xem KDS: Cả Admin và Quản lý đều thấy */}
        {(isAdmin || isManager) && (
          <>
            <Nav.Item>
              <NavLink to="/admin/kds/kitchen" className="nav-link text-white">
                <i className="bi bi-display me-2"></i>
                KDS - Bếp
              </NavLink>
            </Nav.Item>
            <Nav.Item>
              <NavLink to="/admin/kds/bar" className="nav-link text-white">
                <i className="bi bi-display me-2"></i>
                KDS - Bar
              </NavLink>
            </Nav.Item>
          </>
        )}

        {/* Đã xóa link /cashier */}

      </Nav>
      <hr />
      <div>
        <button className="btn btn-outline-light w-100" onClick={handleLogout}>
          <i className="bi bi-box-arrow-right me-2"></i>
          Đăng xuất
        </button>
      </div>
    </div>
  );
};

export default Sidebar;