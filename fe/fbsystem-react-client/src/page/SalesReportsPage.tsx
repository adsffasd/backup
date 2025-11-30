import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { OrderDto, VatInvoiceCreateDto } from '../types';
import axiosInstance from '../api/axiosInstance';
import { Table, Spinner, Card, Form, Col, Row, Button, Badge, Alert, Modal as BootstrapModal } from 'react-bootstrap';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker'; 
import "react-datepicker/dist/react-datepicker.css"; 

const formatDateForApi = (date: Date) => {
    return date.toISOString().split('T')[0];
}

const SalesReportsPage = () => {
    const [startDate, setStartDate] = useState(new Date());
    const [endDate, setEndDate] = useState(new Date());
    const [orders, setOrders] = useState<OrderDto[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [reportGenerated, setReportGenerated] = useState(false); 
    const [totalRevenue, setTotalRevenue] = useState(0);
    const [totalOrdersCount, setTotalOrdersCount] = useState(0);

    const [showVatModal, setShowVatModal] = useState(false);
    const [vatFormData, setVatFormData] = useState<Omit<VatInvoiceCreateDto, 'orderId'>>({
        companyName: '',
        taxId: '',
        companyAddress: '',
        customerEmail: ''
    });
    const [selectedOrderIdForVat, setSelectedOrderIdForVat] = useState<number | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const handleFetchReport = async () => {
        setIsLoading(true);
        setReportGenerated(true); 
        try {
            const response = await axiosInstance.get<OrderDto[]>('/api/reports/sales-history', {
                params: {
                    startDate: formatDateForApi(startDate),
                    endDate: formatDateForApi(endDate)
                }
            });
            
            setOrders(response.data);

            // Tính toán số liệu tóm tắt từ kết quả trả về
            const totalRev = response.data.reduce((sum, order) => sum + order.totalAmount, 0);
            setTotalRevenue(totalRev);
            setTotalOrdersCount(response.data.length);
            
            if(response.data.length === 0) {
                toast.info("Không tìm thấy hóa đơn nào trong khoảng thời gian này.");
            }

        } catch (err) {
            toast.error('Không thể tải báo cáo.');
        } finally {
            setIsLoading(false);
        }
    };

    // Hàm format tiền
    const formatCurrency = (amount: number) => {
         return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    };

    const handleShowVatModal = (orderId: number) => {
        setSelectedOrderIdForVat(orderId);
        setVatFormData({ companyName: '', taxId: '', companyAddress: '', customerEmail: '' });
        setShowVatModal(true);
    };

    const handleVatInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setVatFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSaveVatInvoice = async (event: FormEvent) => {
        event.preventDefault();
        if (!selectedOrderIdForVat) return;
        setIsSaving(true);
        
        const payload: VatInvoiceCreateDto = {
            ...vatFormData,
            orderId: selectedOrderIdForVat
        };

        try {
            await axiosInstance.post('/api/vatinvoices', payload);
            toast.success("Đã lưu thông tin hóa đơn VAT thành công!");
            setShowVatModal(false);
            setSelectedOrderIdForVat(null);
        } catch (err: any) {
            // API backend sẽ báo lỗi "Đơn hàng này đã được xuất hóa đơn" nếu bấm lần 2
            toast.error(err.response?.data || 'Lưu thông tin VAT thất bại.');
        } finally {
            setIsSaving(false);
        }
    };


    return (
        <>
            <Card className="mt-4 mb-4">
                <Card.Header>
                    <h2 className="mb-0">Báo cáo Doanh thu</h2>
                </Card.Header>
                <Card.Body>
                    <Form as={Row} className="align-items-center">
                        <Col xs="auto">
                            <Form.Label className="mb-0">Từ ngày:</Form.Label>
                        </Col>
                        <Col xs="auto">
                            <DatePicker
                                selected={startDate}
                                onChange={(date: Date | null) => { if (date) setStartDate(date); }}
                                selectsStart
                                startDate={startDate}
                                endDate={endDate}
                                dateFormat="dd/MM/yyyy"
                                className="form-control"
                            />
                        </Col>
                        <Col xs="auto">
                            <Form.Label className="mb-0">Đến ngày:</Form.Label>
                        </Col>
                        <Col xs="auto">
                            <DatePicker
                                selected={endDate}
                                onChange={(date: Date | null) => { if (date) setEndDate(date); }}
                                selectsEnd
                                startDate={startDate}
                                endDate={endDate}
                                minDate={startDate} 
                                dateFormat="dd/MM/yyyy"
                                className="form-control"
                            />
                        </Col>
                        <Col xs="auto">
                            <Button onClick={handleFetchReport} disabled={isLoading}>
                                {isLoading ? <Spinner as="span" size="sm" animation="border" /> : 'Xem Báo cáo'}
                            </Button>
                        </Col>
                    </Form>
                </Card.Body>
            </Card>

            {isLoading ? (
                <div className="text-center p-5"><Spinner animation="border" /></div>
            ) : reportGenerated ? (
                <>
                    <Row className="mb-4 g-4">
                        <Col md={6}>
                            <Card bg="primary" text="white" className="shadow-sm">
                                <Card.Body>
                                    <Card.Title>Tổng Doanh thu</Card.Title>
                                    <Card.Text className="fs-3 fw-bold">
                                        {formatCurrency(totalRevenue)}
                                    </Card.Text>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col md={6}>
                            <Card bg="success" text="white" className="shadow-sm">
                                <Card.Body>
                                    <Card.Title>Tổng số Hóa đơn</Card.Title>
                                    <Card.Text className="fs-3 fw-bold">
                                        {totalOrdersCount}
                                    </Card.Text>
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white">
                            <h5 className="mb-0">Chi tiết Hóa đơn</h5>
                        </Card.Header>
                        <Card.Body style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                            <Table striped bordered hover responsive>
                                <thead>
                                    <tr>
                                        <th>ID Hóa đơn</th>
                                        <th>Tên Bàn</th>
                                        <th>Nhân viên</th>
                                        <th>Thời gian (Tạo)</th>
                                        <th>Trạng thái</th>
                                        <th className="text-end">Tổng tiền</th>
                                        <th>Hành động</th> {/* <-- THÊM CỘT MỚI */}
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.length > 0 ? (
                                        orders.map((order) => (
                                            <tr key={order.orderId}>
                                                <td>{order.orderId}</td>
                                                <td>{order.tableName}</td>
                                                <td>{order.userName}</td>
                                                <td>{new Date(order.orderTime).toLocaleString('vi-VN')}</td>
                                                <td>
                                                    <Badge bg={order.status === 1 ? 'success' : (order.status === 2 ? 'danger' : 'warning')}>
                                                        {order.status === 1 ? 'Đã thanh toán' : (order.status === 2 ? 'Đã hủy' : 'Đang mở')}
                                                    </Badge>
                                                </td>
                                                <td className="text-end fw-bold">{formatCurrency(order.totalAmount)}</td>
                                                
                                                {/* --- THÊM NÚT XUẤT VAT --- */}
                                                <td>
                                                    <Button 
                                                        variant="outline-primary" 
                                                        size="sm"
                                                        onClick={() => handleShowVatModal(order.orderId)}
                                                    >
                                                        Xuất VAT
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={7} className="text-center text-muted">Không có dữ liệu.</td> {/* Tăng colSpan lên 7 */}
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </>
            ) : (
                 <Alert variant="info" className="mt-4">Vui lòng chọn khoảng thời gian và bấm "Xem Báo cáo".</Alert>
            )}

            <BootstrapModal show={showVatModal} onHide={() => setShowVatModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Nhập thông tin Hóa đơn VAT</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSaveVatInvoice}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên công ty</Form.Label>
                            <Form.Control type="text" name="companyName" onChange={handleVatInputChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Mã số thuế</Form.Label>
                            <Form.Control type="text" name="taxId" onChange={handleVatInputChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Địa chỉ công ty</Form.Label>
                            <Form.Control as="textarea" rows={2} name="companyAddress" onChange={handleVatInputChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Email nhận hóa đơn</Form.Label>
                            <Form.Control type="email" name="customerEmail" onChange={handleVatInputChange} required />
                        </Form.Group>
                        <div className="d-flex justify-content-end mt-4">
                            <Button variant="secondary" onClick={() => setShowVatModal(false)} className="me-2">Hủy</Button>
                            <Button variant="primary" type="submit" disabled={isSaving}>
                                {isSaving ? 'Đang lưu...' : 'Lưu'}
                            </Button>
                        </div>
                    </Form>
                </BootstrapModal.Body>
            </BootstrapModal>
        </>
    );
};

export default SalesReportsPage;