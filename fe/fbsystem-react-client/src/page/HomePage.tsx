import { useCallback, useEffect, useState } from 'react';
import type { DashboardStatsDto } from '../types';
import axiosInstance from '../api/axiosInstance';
import { Row, Col, Card, Spinner, Alert, ListGroup, Badge, Button } from 'react-bootstrap';
import { useAuthStore } from '../stores/authStore';
import RevenueChart from '../components/RevenueChart';
import * as signalR from '@microsoft/signalr';
import { toast } from 'react-toastify';

const HomePage = () => {
    const [stats, setStats] = useState<DashboardStatsDto | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [chartDays, setChartDays] = useState(7);
    const [refreshChartTrigger, setRefreshChartTrigger] = useState(0);

    const { token } = useAuthStore();

    const fetchStats = useCallback(async (isSilent = false) => {
        if (!isSilent) setIsLoading(true);
        try {
            const response = await axiosInstance.get<DashboardStatsDto>('/api/dashboard/stats');
            setStats(response.data);
        } catch (err) {
            setError('Không thể tải dữ liệu thống kê.');
        } finally {
            if (!isSilent) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.Warning)
            .build();

        connection.on("RefreshDashboard", () => {
            console.log("SignalR Dashboard: Nhận tín hiệu -> Cập nhật số liệu.");
            fetchStats(true); 
            setRefreshChartTrigger(prev => prev + 1); 
        });

        connection.on("ReceiveNotification", (message: string) => {
            toast.info(message, { autoClose: 10000 }); 
        });

        const startTimeout = setTimeout(async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    await connection.invoke("JoinGroup", "Dashboard");
                    await connection.invoke("JoinGroup", "Admin");
                }
            } catch (err) { console.error(err); }
        }, 100);

        return () => {
            clearTimeout(startTimeout);
            connection.off("RefreshDashboard");
            connection.stop().catch(() => {});
        };
    }, [token, fetchStats]);

    if (isLoading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;
    if (!stats) return <Alert variant="warning">Không có dữ liệu.</Alert>;

    const formatCurrency = (amount: number) => {
         return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    };

    // --- TÍNH TOÁN CHỈ SỐ MỚI ---
    const averageOrderValue = stats.totalOrdersToday > 0 
        ? stats.totalRevenueToday / stats.totalOrdersToday 
        : 0;

    return (
        <div className="p-4">
            {/* <h2 className="mb-4">{userInfo?.username || 'Admin'}</h2> */}

            {/* 4 Thẻ thống kê chính - ĐÃ CẬP NHẬT LÊN 4 CỘT (md={3}) */}
            <Row className="mb-4 g-4">
                <Col md={3}> {/* Cột 1 */}
                    <Card className="shadow-sm border-0 h-100 bg-primary text-white">
                        <Card.Body className="d-flex align-items-center">
                            <i className="bi bi-wallet2 fs-1 me-3"></i>
                            <div>
                                <Card.Title className="mb-0 text-white-50">Doanh thu</Card.Title>
                                <Card.Text className="fs-3 fw-bold">
                                    {formatCurrency(stats.totalRevenueToday)}
                                </Card.Text>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}> {/* Cột 2 */}
                    <Card className="shadow-sm border-0 h-100 bg-success text-white">
                        <Card.Body className="d-flex align-items-center">
                            <i className="bi bi-receipt fs-1 me-3"></i>
                            <div>
                                <Card.Title className="mb-0 text-white-50">Đơn hàng</Card.Title>
                                <Card.Text className="fs-3 fw-bold">
                                    {stats.totalOrdersToday}
                                </Card.Text>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}> {/* CỘT MỚI THỨ 3 */}
                    <Card className="shadow-sm border-0 h-100 bg-info text-white">
                        <Card.Body className="d-flex align-items-center">
                            <i className="bi bi-graph-up-arrow fs-1 me-3"></i> {/* Icon Tăng trưởng */}
                            <div>
                                <Card.Title className="mb-0 text-white-50">TB/Đơn hàng</Card.Title>
                                <Card.Text className="fs-3 fw-bold">
                                    {formatCurrency(averageOrderValue)}
                                </Card.Text>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}> {/* Cột 4 */}
                    <Card className="shadow-sm border-0 h-100 bg-warning text-dark">
                        <Card.Body className="d-flex align-items-center">
                            <i className="bi bi-border-all fs-1 me-3"></i>
                            <div>
                                <Card.Title className="mb-0 text-black-50">Bàn có khách</Card.Title>
                                <Card.Text className="fs-3 fw-bold">
                                    {stats.occupiedTables}
                                </Card.Text>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Row className="g-4">
                <Col md={5}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white border-bottom">
                            <Card.Title as="h5" className="mb-0">
                                <i className="bi bi-star-fill me-2 text-warning"></i>
                                Top Món bán chạy Hôm nay
                            </Card.Title>
                        </Card.Header>
                        <ListGroup variant="flush">
                            {stats.topSellingItemsToday.length > 0 ? (
                                stats.topSellingItemsToday.map((item, index) => (
                                    <ListGroup.Item key={index} className="d-flex justify-content-between align-items-center">
                                        <span>
                                            <i className={`bi bi-trophy-fill me-2 ${index === 0 ? 'text-warning' : (index === 1 ? 'text-secondary' : (index === 2 ? 'text-bronze' : 'text-muted'))}`}></i>
                                            {index + 1}. {item.menuItemName}
                                        </span>
                                        <Badge bg="info" pill>{item.totalSold} đã bán</Badge>
                                    </ListGroup.Item>
                                ))
                            ) : (
                                <ListGroup.Item className="text-muted">
                                    <i className="bi bi-info-circle me-2"></i>
                                    Chưa có món nào được bán hôm nay.
                                </ListGroup.Item>
                            )}
                        </ListGroup>
                    </Card>
                </Col>

                {/* CỘT PHẢI: BIỂU ĐỒ DOANH THU (MỚI) */}
                <Col md={7}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white border-bottom d-flex justify-content-between align-items-center">
                            <Card.Title as="h5" className="mb-0"><i className="bi bi-bar-chart-line-fill me-2"></i> Biểu đồ Doanh thu</Card.Title>
                            <div>
                                <Button variant={chartDays === 7 ? 'primary' : 'outline-secondary'} size="sm" className="me-2" onClick={() => setChartDays(7)}>7 ngày</Button>
                                <Button variant={chartDays === 30 ? 'primary' : 'outline-secondary'} size="sm" onClick={() => setChartDays(30)}>30 ngày</Button>
                            </div>
                        </Card.Header>
                        <Card.Body>
                            {/* Thêm key để force re-render khi có tín hiệu mới */}
                            <RevenueChart key={refreshChartTrigger} daysToFetch={chartDays} />
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </div>
    );
};

export default HomePage;