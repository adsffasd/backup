import { useCallback, useEffect, useState } from "react"
import type { TableDto } from "../types"
import axiosInstance from "../api/axiosInstance";
import { Alert, Badge, Card, Col, Dropdown, Row, Spinner, Form, Modal as BootstrapModal, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import * as signalR from '@microsoft/signalr';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

const PosPage = () => {
    const [tables, setTables] = useState<TableDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const navigate = useNavigate();
    const { userInfo, clearToken, token } = useAuthStore();
    const canReserve = userInfo?.roles.includes('Admin') || userInfo?.roles.includes('Quản lý');

    const [showActionModal, setShowActionModal] = useState(false); // Modal chọn hành động cho bàn trống
    const [showReserveModal, setShowReserveModal] = useState(false);
    const [showInfoModal, setShowInfoModal] = useState(false);
    const [selectedTable, setSelectedTable] = useState<TableDto | null>(null);

    const [reserveForm, setReserveForm] = useState({
        customerName: '',
        phoneNumber: '',
        reservationTime: new Date(), // Mặc định giờ hiện tại
        guestCount: 2,
        email: ''
    });

    const handleLogout = async () => {
        try {
            const roles = userInfo?.roles || [];

            if (roles.includes('Nhân viên') || roles.includes('Quản lý')) 
            {
                await axiosInstance.post('/api/account/clock-out');
            }
        } catch (err) {
            console.error("Lỗi khi clock-out lúc đăng xuất:", err);
        } finally {
            clearToken();
            window.location.href = '/login';
        }
    };

    const handleTableClick = (table: TableDto) => {
        setSelectedTable(table);
        
        if (table.status === 0) { 
            setShowActionModal(true);
        } 
        else if (table.status === 1) { 
            navigate(`/order/${table.tableId}`);
        }
        else if (table.status === 2) { 
            setShowInfoModal(true);
        }
    };

    const handleOpenOrder = () => {
        if (selectedTable) navigate(`/order/${selectedTable.tableId}`);
    };

    const handleOpenReserveFromAction = () => {
        setShowActionModal(false); // Đóng modal chọn
        // Reset form và mở modal đặt bàn
        setReserveForm({ 
            customerName: '', 
            phoneNumber: '', 
            reservationTime: new Date(new Date().getTime() + 30*60000), 
            guestCount: 2, 
            email: '' 
        });
        setShowReserveModal(true);
    };

    const handleSubmitReservation = async () => {
        if (!selectedTable) return;
        try {
            await axiosInstance.post(`/api/tables/${selectedTable.tableId}/reserve`, {
                ...reserveForm,
                reservationTime: reserveForm.reservationTime
            });
            toast.success(`Đã đặt bàn ${selectedTable.name}`);
            setShowReserveModal(false);
            fetchTables(true);
        } catch (err: any) {
            toast.error(err.response?.data?.message || "Lỗi đặt bàn");
        }
    };

    const handleCancelReservation = async () => {
        if (!selectedTable) return;
        if (!window.confirm("Hủy đặt bàn này?")) return;
        try {
            await axiosInstance.post(`/api/tables/${selectedTable.tableId}/unreserve`);
            toast.success("Đã hủy đặt bàn.");
            setShowInfoModal(false);
            fetchTables(true);
        } catch (err: any) { toast.error("Lỗi hủy đặt."); }
    };

    const handleCheckIn = () => {
        if (selectedTable) navigate(`/order/${selectedTable.tableId}`);
    };

    const fetchTables = useCallback(async (isSilent = false) => {
        if (!isSilent) setIsLoading(true);
        try {
            const response = await axiosInstance.get<TableDto[]>('/api/tables');
            setTables(response.data);
        } catch (err) {
            console.error("Lỗi tải danh sách bàn:", err);
            setError("Không thể tải danh sách bàn.");
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchTables();
    }, [fetchTables]);

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.Warning)
            .build();

        connection.on("RefreshTables", () => {
            console.log("SignalR POS: Nhận tín hiệu RefreshTables -> Reload.");
            fetchTables(true); 
        });

        const startConnection = async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    console.log("SignalR POS: Đã kết nối.");
                    await connection.invoke("JoinGroup", "POS"); 
                }
            } catch (err) {
                console.error("SignalR Error:", err);
            }
        };

        const timeoutId = setTimeout(() => startConnection(), 100);

        return () => {
            clearTimeout(timeoutId);
            connection.off("RefreshTables");
            connection.stop().catch(() => {});
        };
    }, [token, fetchTables]);

    const getStatusVariant = (status: number) => {
        switch(status){
            case 0: return 'outline-success';
            case 1: return 'outline-danger';
            case 2: return 'outline-info';
            default: return 'outline-secondary';
        }
    };

    const getStatusText = (status: number) => {
        switch(status){
            case 0: return 'Trống';
            case 1: return 'Có khách';
            case 2: return 'Đã đặt';
            default: return 'Không xác định';
        }
    };

    if(isLoading) return <Spinner animation="border" />
    if(error) return <Alert variant="danger">{error}</Alert>

    return (
        <div className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="mb-0">Sơ đồ Bàn</h2>
                {userInfo && ( // Chỉ hiển thị nếu đã lấy được thông tin user
                    <Dropdown align="end">
                        <Dropdown.Toggle variant="outline-secondary" id="dropdown-user-pos">
                            <i className="bi bi-person-circle me-2"></i>
                            {userInfo.username}
                        </Dropdown.Toggle>

                        <Dropdown.Menu>
                            <Dropdown.Item onClick={handleLogout}>
                                <i className="bi bi-box-arrow-right me-2"></i>
                                Đăng xuất
                            </Dropdown.Item>
                            <Dropdown.Item onClick={() => navigate('/profile')}>
                                <i className="bi bi-person-badge me-2"></i> Hồ sơ cá nhân
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                )}
            </div>
            <Row>
                {tables.map((table) => (
                    <Col key={table.tableId} xs={6} sm={4} md={3} lg={2} className="mb-4">
                        <Card 
                            className="table-card h-100 shadow-sm"
                            border={getStatusVariant(table.status).replace('outline-', '')} 
                            style={{ cursor: 'pointer', transition: 'all 0.2s' }} 
                            onClick={() => handleTableClick(table)} 
                        >
                            <Card.Body className="d-flex flex-column justify-content-center align-items-center">
                                <Card.Title className="fw-bold fs-4 mb-2">{table.name}</Card.Title>
                                <Badge pill bg={getStatusVariant(table.status).replace('outline-', '')} className="px-3 py-2">
                                    {getStatusText(table.status)}
                                </Badge>
                            </Card.Body>
                        </Card>
                    </Col>
                ))}
            </Row>


            <BootstrapModal show={showActionModal} onHide={() => setShowActionModal(false)} centered size="sm">
                <BootstrapModal.Header closeButton><BootstrapModal.Title>{selectedTable?.name}</BootstrapModal.Title></BootstrapModal.Header>
                <BootstrapModal.Body className="d-grid gap-2">
                    <Button variant="success" size="lg" onClick={handleOpenOrder}>
                        <i className="bi bi-cart-plus me-2"></i> Tạo đơn mới (Order)
                    </Button>
                    {canReserve && (
                        <Button variant="outline-warning" size="lg" onClick={handleOpenReserveFromAction}>
                            <i className="bi bi-calendar-event me-2"></i> Đặt bàn trước
                        </Button>
                    )}
                </BootstrapModal.Body>
            </BootstrapModal>

            {/* --- MODAL 2: FORM ĐẶT BÀN --- */}
            <BootstrapModal show={showReserveModal} onHide={() => setShowReserveModal(false)} centered>
                <BootstrapModal.Header closeButton><BootstrapModal.Title>Đặt bàn - {selectedTable?.name}</BootstrapModal.Title></BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên khách</Form.Label><Form.Control value={reserveForm.customerName} onChange={e => setReserveForm({...reserveForm, customerName: e.target.value})} autoFocus />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>SĐT</Form.Label><Form.Control value={reserveForm.phoneNumber} onChange={e => setReserveForm({...reserveForm, phoneNumber: e.target.value})} />
                        </Form.Group>
                        <Row className="mb-3">
                            <Col><Form.Label>Giờ đến</Form.Label><DatePicker selected={reserveForm.reservationTime} onChange={(d:Date|null) => d && setReserveForm({...reserveForm, reservationTime: d})} showTimeSelect dateFormat="Pp" className="form-control" /></Col>
                            <Col><Form.Label>Số khách</Form.Label><Form.Control type="number" value={reserveForm.guestCount} onChange={e => setReserveForm({...reserveForm, guestCount: parseInt(e.target.value)})} /></Col>
                        </Row>
                        <Form.Group className="mb-3"><Form.Label>Email</Form.Label><Form.Control type="email" value={reserveForm.email} onChange={e => setReserveForm({...reserveForm, email: e.target.value})} /></Form.Group>
                    </Form>
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    <Button variant="secondary" onClick={() => setShowReserveModal(false)}>Hủy</Button>
                    <Button variant="primary" onClick={handleSubmitReservation}>Lưu Đặt bàn</Button>
                </BootstrapModal.Footer>
            </BootstrapModal>

            {/* --- MODAL 3: THÔNG TIN BÀN ĐÃ ĐẶT --- */}
            <BootstrapModal show={showInfoModal} onHide={() => setShowInfoModal(false)} centered>
                <BootstrapModal.Header closeButton><BootstrapModal.Title>Thông tin Đặt bàn</BootstrapModal.Title></BootstrapModal.Header>
                <BootstrapModal.Body>
                    {selectedTable && (
                        <div>
                            <h4 className="text-center text-warning mb-3">{selectedTable.name}</h4>
                            <p><strong>Khách:</strong> {selectedTable.reservationName}</p>
                            <p><strong>SĐT:</strong> {selectedTable.reservationPhone}</p>
                            <p><strong>Giờ:</strong> {selectedTable.reservationTime ? new Date(selectedTable.reservationTime).toLocaleString('vi-VN') : ''}</p>
                            <p><strong>Số khách:</strong> {selectedTable.guestCount}</p>
                        </div>
                    )}
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    <Button variant="outline-danger" className="me-auto" onClick={handleCancelReservation}>Hủy đặt</Button>
                    <Button variant="outline-success" onClick={handleCheckIn}>Order</Button>
                </BootstrapModal.Footer>
            </BootstrapModal>
        </div>
    );
};

export default PosPage;