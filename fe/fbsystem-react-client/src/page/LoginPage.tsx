import { useState } from 'react';
import type { FormEvent } from 'react';
import axiosInstance from '../api/axiosInstance';
import { useAuthStore } from '../stores/authStore';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';


import { Container, Card, Form, Button, Spinner, InputGroup } from 'react-bootstrap';

// Định nghĩa "khuôn mẫu" cho dữ liệu trả về từ API
interface LoginResponse {
  token: string;
  expiration: string;
}

const LoginPage = () => {
  // Dùng useState để lưu trữ trạng thái của form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  //const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const setToken = useAuthStore((state) => state.setToken);

  const navigate = useNavigate();

  // Hàm xử lý khi người dùng bấm nút "Đăng nhập"
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault(); // Ngăn trình duyệt tải lại trang
    setIsLoading(true);
    //setError(null);

    try {
      const response = await axiosInstance.post<LoginResponse>(
        '/api/account/login',
        { username, password }
      );

      setToken(response.data.token);

      const userInfo = useAuthStore.getState().userInfo;

      let targetUrl = '/';
      if (userInfo?.roles.includes('Admin') || userInfo?.roles.includes('Quản lý')) {
        targetUrl = '/dashboard';
      } else if (userInfo?.roles.includes('Bếp')) {
        targetUrl = '/kds/kitchen';
      } else if (userInfo?.roles.includes('Pha chế')) {
        targetUrl = '/kds/bar';
      } else if (userInfo?.roles.includes('Thu ngân')) {
         targetUrl = '/cashier';
      }

      navigate(targetUrl, { replace: true });
      window.location.reload();

      // alert('Đăng nhập thành công! Token đã được lưu vào kho và localStorage.');

    } catch (err) {
      toast.error('Tên đăng nhập hoặc mật khẩu không chính xác.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Container className="d-flex align-items-center justify-content-center" style={{ minHeight: '100vh' }}>
      <Card style={{ width: '24rem' }}>
        <Card.Body>
          <Card.Title className="text-center mb-4">Đăng nhập hệ thống</Card.Title>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="formBasicUsername">
              <Form.Label>Tên đăng nhập</Form.Label>
              <Form.Control
                type="text"
                placeholder="Nhập tên đăng nhập"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formBasicPassword">
              <Form.Label>Mật khẩu</Form.Label>
              <InputGroup>
                <Form.Control
                  type={showPassword ? 'text' : 'password'} // Thay đổi type dựa trên state
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Button variant="outline-secondary" onClick={() => setShowPassword(!showPassword)}>
                  {/* Thay đổi icon dựa trên state */}
                  <i className={showPassword ? "bi bi-eye-slash-fill" : "bi bi-eye-fill"}></i>
                </Button>
              </InputGroup>
            </Form.Group>

            <div className="d-grid">
              <Button variant="primary" type="submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Spinner as="span" animation="border" size="sm" role="status" aria-hidden="true" />
                    <span> Đang xử lý...</span>
                  </>
                ) : (
                  'Đăng nhập'
                )}
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default LoginPage;