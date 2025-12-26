import { useEffect, useState } from 'react';
import { Card, Row, Col, Form, Button, Spinner, Alert, Modal } from 'react-bootstrap';
import axiosInstance from '../api/axiosInstance';
import { toast } from 'react-toastify';
import type { UserProfileDto } from '../types'; 
import { useAuthStore } from '../stores/authStore'; 
import { useNavigate } from 'react-router-dom';

const UserProfilePage = () => {
    const [profile, setProfile] = useState<UserProfileDto | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();
    const { userInfo } = useAuthStore();

    // State Đổi mật khẩu
    const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [isChangingPass, setIsChangingPass] = useState(false);

    // State Báo sai thông tin
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportMessage, setReportMessage] = useState('');
    const [isSendingReport, setIsSendingReport] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const res = await axiosInstance.get<UserProfileDto>('/api/account/profile');
                setProfile(res.data);
            } catch (err) { toast.error("Lỗi tải hồ sơ."); }
            finally { setIsLoading(false); }
        };
        fetchProfile();
    }, []);

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (passForm.newPassword !== passForm.confirmPassword) {
            toast.error("Mật khẩu mới không khớp."); return;
        }
        setIsChangingPass(true);
        try {
            await axiosInstance.post('/api/account/change-password', {
                currentPassword: passForm.currentPassword,
                newPassword: passForm.newPassword
            });
            toast.success("Đổi mật khẩu thành công!");
            setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (err: any) {
            toast.error(err.response?.data || "Đổi mật khẩu thất bại.");
        } finally { setIsChangingPass(false); }
    };

    const handleSendReport = async () => {
        if (!reportMessage.trim()) return;
        setIsSendingReport(true);
        try {
            await axiosInstance.post('/api/account/request-update-info', { message: reportMessage });
            toast.success("Đã gửi yêu cầu cho Admin.");
            setShowReportModal(false);
            setReportMessage('');
        } catch (err) { toast.error("Gửi yêu cầu thất bại."); }
        finally { setIsSendingReport(false); }
    };

    const handleBack = () => {
        const roles = userInfo?.roles || [];
        if (roles.includes('Admin')) navigate('/admin');
        else if (roles.includes('Thu ngân')) navigate('/cashier');
        else if (roles.includes('Bếp')) navigate('/kds/kitchen');
        else if (roles.includes('Pha chế')) navigate('/kds/bar');
        else navigate('/pos'); // Nhân viên / Quản lý
    };

    if (isLoading) return <div className="text-center p-5"><Spinner animation="border"/></div>;
    if (!profile) return <Alert variant="danger">Không tìm thấy thông tin.</Alert>;

    return (
        <div className="p-4 container" style={{ maxWidth: '1000px' }}>
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="mb-0">Hồ sơ cá nhân</h2>
                <Button variant="secondary" onClick={handleBack}>
                    <i className="bi bi-arrow-left me-2"></i> Quay lại làm việc
                </Button>
            </div>
            <Row>
                <Col md={6}>
                    <Card className="mb-4 shadow-sm">
                        <Card.Header><h5 className="mb-0">Thông tin tài khoản</h5></Card.Header>
                        <Card.Body>
                            <Form>
                                <Form.Group className="mb-3">
                                    <Form.Label>Họ và Tên</Form.Label>
                                    <Form.Control value={profile.fullName} disabled readOnly className="bg-light" />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Tên đăng nhập</Form.Label>
                                    <Form.Control value={profile.username} disabled readOnly className="bg-light" />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Vai trò</Form.Label>
                                    <Form.Control value={profile.role} disabled readOnly className="bg-light" />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Email</Form.Label>
                                    <Form.Control value={profile.email || ''} disabled readOnly className="bg-light" />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Số điện thoại</Form.Label>
                                    <Form.Control value={profile.phoneNumber || ''} disabled readOnly className="bg-light" />
                                </Form.Group>
                                
                                <div className="mt-4 p-3 bg-warning-subtle rounded border border-warning">
                                    <small className="text-muted d-block mb-2">
                                        <i className="bi bi-info-circle me-1"></i>
                                        Thông tin sai sót? Vui lòng gửi yêu cầu chỉnh sửa cho Quản trị viên.
                                    </small>
                                    <Button variant="outline-warning" size="sm" onClick={() => setShowReportModal(true)}>
                                        Báo sai thông tin
                                    </Button>
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </Col>

                {/* CỘT PHẢI: ĐỔI MẬT KHẨU */}
                <Col md={6}>
                    <Card className="shadow-sm">
                        <Card.Header><h5 className="mb-0">Đổi mật khẩu</h5></Card.Header>
                        <Card.Body>
                            <Form onSubmit={handleChangePassword}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Mật khẩu hiện tại</Form.Label>
                                    <Form.Control 
                                        type="password" required 
                                        value={passForm.currentPassword}
                                        onChange={e => setPassForm({...passForm, currentPassword: e.target.value})}
                                    />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Mật khẩu mới</Form.Label>
                                    <Form.Control 
                                        type="password" required minLength={6}
                                        value={passForm.newPassword}
                                        onChange={e => setPassForm({...passForm, newPassword: e.target.value})}
                                    />
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label>Xác nhận mật khẩu mới</Form.Label>
                                    <Form.Control 
                                        type="password" required minLength={6}
                                        value={passForm.confirmPassword}
                                        onChange={e => setPassForm({...passForm, confirmPassword: e.target.value})}
                                    />
                                </Form.Group>
                                <div className="text-end">
                                    <Button type="submit" variant="primary" disabled={isChangingPass}>
                                        {isChangingPass ? 'Đang đổi...' : 'Cập nhật mật khẩu'}
                                    </Button>
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* MODAL BÁO SAI THÔNG TIN */}
            <Modal show={showReportModal} onHide={() => setShowReportModal(false)} centered>
                <Modal.Header closeButton><Modal.Title>Báo sai thông tin</Modal.Title></Modal.Header>
                <Modal.Body>
                    <Form.Group>
                        <Form.Label>Nội dung cần sửa:</Form.Label>
                        <Form.Control 
                            as="textarea" rows={4} 
                            placeholder="Ví dụ: Số điện thoại của tôi sai, đúng là 09xxxx..."
                            value={reportMessage}
                            onChange={e => setReportMessage(e.target.value)}
                        />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowReportModal(false)}>Hủy</Button>
                    <Button variant="primary" onClick={handleSendReport} disabled={isSendingReport}>
                        {isSendingReport ? 'Đang gửi...' : 'Gửi yêu cầu'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default UserProfilePage;