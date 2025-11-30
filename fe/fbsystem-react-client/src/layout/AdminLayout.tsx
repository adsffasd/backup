import { Col, Container, Row } from 'react-bootstrap';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

const AdminLayout = () => {
  return (
    <Container fluid className="p-0 vh-100 overflow-hidden"> {/* vh-100: Full màn hình, overflow-hidden: Không cuộn cả trang */}
      <Row className="g-0 h-100">
        <Col md={2} lg={2} className="d-none d-md-block bg-dark text-white h-100">
          <Sidebar />
        </Col>
        <Col md={10} lg={10} className="h-100 overflow-auto bg-light"> {/* overflow-auto: Cuộn khi dài */}
          <div className="p-4">
            <Outlet />
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminLayout;