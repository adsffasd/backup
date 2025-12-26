import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { OrderItemStatus, type KdsItemDto, type UpdateOrderItemStatusDto, ProcessingStation } from '../types'; 
import axiosInstance from '../api/axiosInstance';
import { Spinner, Alert, Card, Row, Col, Badge, Button, Dropdown } from 'react-bootstrap';
import { useAuthStore } from '../stores/authStore';
import { useSignalR } from '../hooks/useSignalR';
import { toast } from 'react-toastify';

const getStationEnum = (stationName?: string): ProcessingStation | undefined => {
    if (!stationName) return undefined;
    const lowerCaseName = stationName.toLowerCase();
    if (lowerCaseName === 'kitchen') return ProcessingStation.Kitchen;
    if (lowerCaseName === 'bar') return ProcessingStation.Bar;
    return undefined;
};

const KdsPage = () => {
    const { station } = useParams<{ station: string }>();
    const { userInfo, clearToken } = useAuthStore();
    const navigate = useNavigate();

    const groupName = station ? station.charAt(0).toUpperCase() + station.slice(1) : '';
    const stationEnum = getStationEnum(station);

    const { items, setItems } = useSignalR(groupName);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // --- STATE MỚI: Lưu trữ các món đã xong để hiển thị bên cột phải ---
    const [completedBuffer, setCompletedBuffer] = useState<KdsItemDto[]>([]);
    // -------------------------------------------------------------------

    const handleLogout = async () => {
        try {
            const roles = userInfo?.roles || [];
            if (roles.includes('Bếp') || roles.includes('Pha chế') || roles.includes('Quản lý')) 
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

    useEffect(() => {
        const fetchInitialData = async () => {
            if (stationEnum === undefined) {
                setError('Trạm không hợp lệ.');
                setIsLoading(false);
                return;
            }
            setIsLoading(true);
            try {
                const response = await axiosInstance.get<KdsItemDto[]>('/api/kitchen/items', {
                    params: { station: stationEnum }
                });
                setItems(response.data);
            } catch (err) {
                setError('Không thể tải dữ liệu KDS ban đầu.');
                toast.error('Không thể tải dữ liệu KDS ban đầu.');
            } finally {
                setIsLoading(false);
            }
        };

        if (groupName) fetchInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stationEnum, groupName]);


    // --- LOGIC XỬ LÝ TRẠNG THÁI ---
    const handleUpdateStatus = async (orderItemId: number, newStatus: OrderItemStatus) => {
        try {
            // 1. Nếu là hoàn thành -> Chuyển sang cột phải
            if (newStatus === OrderItemStatus.Completed) {
                const item = items.find(i => i.orderItemId === orderItemId);
                if (item) {
                    // Thêm vào danh sách bên phải
                    setCompletedBuffer(prev => [{ ...item, status: OrderItemStatus.Completed }, ...prev]);
                    // Xóa khỏi danh sách bên trái ngay lập tức
                    setItems(prev => prev.filter(i => i.orderItemId !== orderItemId));
                }
            } else {
                // Nếu chỉ là đang làm -> Cập nhật trạng thái tại chỗ
                setItems(prevItems => prevItems.map(item =>
                    item.orderItemId === orderItemId ? { ...item, status: newStatus } : item
                ));
            }

            // 2. Gọi API
            const payload: UpdateOrderItemStatusDto = { newStatus };
            await axiosInstance.put(`/api/kitchen/items/${orderItemId}/status`, payload);
            
        } catch (err) {
            toast.error('Cập nhật trạng thái thất bại!');
        }
    };

    // --- LOGIC XÓA KHỎI CỘT PHẢI ---
    const handleDismiss = (orderItemId: number) => {
        setCompletedBuffer(prev => prev.filter(item => item.orderItemId !== orderItemId));
    };

    const getStatusClassName = (status: OrderItemStatus): string => {
         switch (status) {
            case OrderItemStatus.Pending: return 'pending';
            case OrderItemStatus.Processing: return 'processing';
            case OrderItemStatus.Completed: return 'completed'; 
            default: return 'unknown';
        }
    };

    if (isLoading) return <div className="d-flex justify-content-center mt-5"><Spinner animation="border" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;

    // Lọc danh sách bên trái (Chỉ hiện Chờ & Đang làm)
    const activeItems = items.filter(item => item.status !== OrderItemStatus.Completed)
                             .sort((a, b) => new Date(a.orderTime).getTime() - new Date(b.orderTime).getTime());

    return (
        <div className="p-4 bg-light min-vh-100 d-flex flex-column">
            {/* Header giữ nguyên */}
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="mb-0 text-capitalize">Màn hình {station}</h2>
                {userInfo && (
                    <Dropdown align="end">
                        <Dropdown.Toggle variant="outline-secondary" id="dropdown-user">
                            <i className="bi bi-person-circle me-2"></i>
                            {userInfo.username} 
                        </Dropdown.Toggle>
                        <Dropdown.Menu>
                            <Dropdown.Item onClick={handleLogout}><i className="bi bi-box-arrow-right me-2"></i> Đăng xuất</Dropdown.Item>
                            <Dropdown.Item onClick={() => navigate('/profile')}><i className="bi bi-person-badge me-2"></i> Hồ sơ cá nhân</Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                )}
            </div>

            {/* CHIA LAYOUT 2 CỘT */}
            <Row className="flex-grow-1">
                
                {/* --- CỘT TRÁI (9 phần): Danh sách đang làm (Giao diện CŨ giữ nguyên) --- */}
                <Col md={9} className="border-end">
                    {activeItems.length === 0 ? (
                        <Alert variant="info">Hiện không có món nào cần xử lý.</Alert>
                    ) : (
                        <Row xs={1} md={2} lg={3} xl={3} className="g-3">
                            {activeItems.map((item) => (
                                <Col key={item.orderItemId}>
                                    {/* --- CARD CŨ CỦA BẠN --- */}
                                    <Card className={`mb-3 kds-ticket status-${getStatusClassName(item.status)} h-100`}>
                                        <Card.Header className="d-flex justify-content-between align-items-center">
                                            <span className="fw-bold fs-5">{item.tableName}</span>
                                            <Badge bg={item.status === OrderItemStatus.Pending ? "secondary" : "warning"}>
                                                {item.status === OrderItemStatus.Pending ? 'Chờ' : 'Đang làm'}
                                            </Badge>
                                        </Card.Header>
                                        <Card.Body>
                                            <Card.Title className="fs-6 fw-bold">
                                                {item.quantity} x {item.menuItemName}
                                            </Card.Title>
                                            {item.notes && (
                                                <Card.Text className="text-danger fst-italic">
                                                    Ghi chú: {item.notes}
                                                </Card.Text>
                                            )}
                                            <div className="d-flex justify-content-end mt-2">
                                                {item.status === OrderItemStatus.Pending && (
                                                    <Button
                                                        variant="warning" size="sm"
                                                        onClick={() => handleUpdateStatus(item.orderItemId, OrderItemStatus.Processing)}
                                                    >
                                                        Bắt đầu làm
                                                    </Button>
                                                )}
                                                {item.status === OrderItemStatus.Processing && (
                                                    <Button
                                                        variant="success" size="sm"
                                                        onClick={() => handleUpdateStatus(item.orderItemId, OrderItemStatus.Completed)}
                                                    >
                                                        Hoàn thành
                                                    </Button>
                                                )}
                                            </div>
                                        </Card.Body>
                                        <Card.Footer className="text-muted text-end" style={{fontSize: '0.8rem'}}>
                                            {new Date(item.orderTime).toLocaleTimeString('vi-VN')}
                                        </Card.Footer>
                                    </Card>
                                    {/* ----------------------- */}
                                </Col>
                            ))}
                        </Row>
                    )}
                </Col>

                {/* --- CỘT PHẢI (3 phần): Danh sách đã xong --- */}
                <Col md={3} className="bg-white p-3 rounded shadow-sm" style={{height: 'fit-content'}}>
                    <h5 className="text-success border-bottom pb-2 mb-3">
                        <i className="bi bi-check-circle-fill me-2"></i>
                        Đã xong ({completedBuffer.length})
                    </h5>
                    
                    {completedBuffer.length === 0 ? (
                        <div className="text-muted text-center small fst-italic">Trống</div>
                    ) : (
                        <div className="d-flex flex-column gap-2">
                            {completedBuffer.map((item) => (
                                <Card 
                                    key={item.orderItemId} 
                                    className="border-success shadow-sm"
                                    style={{cursor: 'pointer'}}
                                    title="Bấm để ẩn"
                                    onClick={() => handleDismiss(item.orderItemId)} // Bấm thì biến mất
                                >
                                    <Card.Body className="p-2">
                                        <div className="d-flex justify-content-between">
                                            <span className="fw-bold text-success">{item.menuItemName}</span>
                                            <span className="badge bg-secondary">{item.quantity}</span>
                                        </div>
                                        <div className="d-flex justify-content-between align-items-center mt-1">
                                            <small className="text-muted">{item.tableName}</small>
                                            <i className="bi bi-x-circle text-secondary"></i>
                                        </div>
                                    </Card.Body>
                                </Card>
                            ))}
                        </div>
                    )}
                </Col>
            </Row>
        </div>
    );
};

export default KdsPage;