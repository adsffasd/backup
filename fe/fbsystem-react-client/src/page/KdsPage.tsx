import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { OrderItemStatus, type KdsItemDto, type UpdateOrderItemStatusDto } from '../types'; 
import axiosInstance from '../api/axiosInstance';
import { Spinner, Alert, Card, Row, Col, Badge, Button, Dropdown } from 'react-bootstrap';
import { ProcessingStation } from '../types'; 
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

    const groupName = station ? station.charAt(0).toUpperCase() + station.slice(1) : '';
    const stationEnum = getStationEnum(station);

    const { items, setItems, isConnected } = useSignalR(groupName);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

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
            setError(null);
            try {
                // Chúng ta vẫn gọi API KDS cũ 1 lần
                const response = await axiosInstance.get<KdsItemDto[]>('/api/kitchen/items', {
                    params: { station: stationEnum }
                });
                setItems(response.data); // Gán dữ liệu ban đầu vào state của SignalR
            } catch (err) {
                setError('Không thể tải dữ liệu KDS ban đầu.');
                toast.error('Không thể tải dữ liệu KDS ban đầu.');
            } finally {
                setIsLoading(false);
            }
        };

        if (groupName) {
            fetchInitialData();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stationEnum, groupName]);

    const handleUpdateStatus = async (orderItemId: number, newStatus: OrderItemStatus) => {
        try {
            // Cập nhật giao diện ngay lập tức (Optimistic Update)
            setItems(prevItems => {
                if (newStatus === OrderItemStatus.Completed) {
                    return prevItems.filter(item => item.orderItemId !== orderItemId);
                } else {
                    return prevItems.map(item =>
                        item.orderItemId === orderItemId
                            ? { ...item, status: newStatus } 
                            : item
                    );
                }});

            const payload: UpdateOrderItemStatusDto = { newStatus };
            await axiosInstance.put(`/api/kitchen/items/${orderItemId}/status`, payload);
            
        } catch (err) {
            toast.error('Cập nhật trạng thái thất bại!');
            // TODO: Nếu lỗi, nên gọi lại fetchInitialData() để đồng bộ lại
        }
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

    return (
        <div className="p-4 bg-light min-vh-100">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="mb-0 text-capitalize">Màn hình {station}
                    {/* <Badge bg={isConnected ? 'success' : 'danger'} className="ms-2" pill>
                        {isConnected ? 'Real-time' : 'Connecting...'}
                    </Badge> */}
                </h2>
                {userInfo && (
                    <Dropdown align="end">
                        <Dropdown.Toggle variant="outline-secondary" id="dropdown-user">
                            <i className="bi bi-person-circle me-2"></i>
                            {userInfo.username} 
                        </Dropdown.Toggle>

                        <Dropdown.Menu>
                            <Dropdown.Item onClick={handleLogout}>
                                <i className="bi bi-box-arrow-right me-2"></i>
                                Đăng xuất
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                )}
            </div>
            {items.filter(item => item.status !== OrderItemStatus.Completed).length === 0 && !isLoading ? (
                <Alert variant="info">Hiện không có món nào cần xử lý.</Alert>
            ) : (
                <Row xs={1} md={2} lg={3} xl={4} className="g-3">
                    {items
                        .filter(item => item.status !== OrderItemStatus.Completed)
                        .sort((a, b) => new Date(a.orderTime).getTime() - new Date(b.orderTime).getTime()) // Sắp xếp (cũ nhất trước)
                        .map((item) => (
                            <Col key={item.orderItemId}>
                                <Card className={`mb-3 kds-ticket status-${getStatusClassName(item.status)}`}>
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
                                                    variant="warning"
                                                    size="sm"
                                                    onClick={() => handleUpdateStatus(item.orderItemId, OrderItemStatus.Processing)}
                                                >
                                                    Bắt đầu làm
                                                </Button>
                                            )}
                                            {item.status === OrderItemStatus.Processing && (
                                                <Button
                                                    variant="success"
                                                    size="sm"
                                                    onClick={() => handleUpdateStatus(item.orderItemId, OrderItemStatus.Completed)}
                                                >
                                                    Hoàn thành
                                                </Button>
                                            )}
                                        </div>
                                    </Card.Body>
                                    <Card.Footer className="text-muted text-end" style={{fontSize: '0.8rem'}}>
                                        {/* SỬA LỖI 4: Dùng lại logic hiển thị thời gian cũ */}
                                        {new Date(item.orderTime).toLocaleTimeString('vi-VN')}
                                    </Card.Footer>
                                </Card>
                    </Col>
                ))}
            </Row>
            )}
        </div>
    );
};

export default KdsPage;