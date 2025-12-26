import { Col, Container, Row } from 'react-bootstrap';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationDropdown from '../components/NotificationDropdown';
import { useAuthStore } from '../stores/authStore';

const AdminLayout = () => {
  const { userInfo } = useAuthStore();
  const isAdmin = userInfo?.roles.includes('Admin') ?? false;
  return (
    <Container fluid className="p-0 vh-100 overflow-hidden"> 
      <Row className="g-0 h-100">
        <Col md={2} lg={2} className="d-none d-md-block bg-dark text-white h-100">
          <Sidebar />
        </Col>

        <Col md={10} lg={10} className="h-100 d-flex flex-column bg-light">
          {isAdmin && (
            <div className="bg-white border-bottom px-4 py-2 d-flex justify-content-between align-items-center">
            <h5 className="mb-0 text-muted">Quản trị hệ thống</h5>
              <div className="d-flex align-items-center">
                <NotificationDropdown /> 
              </div>
          </div>
          )}
          <div className="flex-grow-1 overflow-auto p-4">
            <Outlet />
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminLayout;