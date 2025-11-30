import { useEffect, useState } from 'react';
import type { VatInvoiceDto } from '../types';
import { InvoiceStatus } from '../types'; // Import enum
import axiosInstance from '../api/axiosInstance';
import { Table, Spinner, Alert, Button, Card, Form, Col, Row, Badge } from 'react-bootstrap';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

// const formatDateForApi = (date: Date) => {
//      return date.toISOString().split('T')[0];
// }

const VatManagementPage = () => {
    const [invoices, setInvoices] = useState<VatInvoiceDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [filterStatus, setFilterStatus] = useState<string>('0'); // Mặc định xem HĐ "Đã yêu cầu"
    const [startDate, setStartDate] = useState(new Date()); 
    const [endDate, setEndDate] = useState(new Date());
    
    const [isSendingId, setIsSendingId] = useState<number | null>(null);

    const fetchInvoices = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await axiosInstance.get<VatInvoiceDto[]>('/api/vatinvoices', {
                params: { 
                    status: filterStatus === 'all' ? undefined : parseInt(filterStatus) // Gửi số 0, 1 hoặc null
                }
            });

            const filteredData = response.data.filter(inv => {
                const invDate = new Date(inv.createdAt);
                const start = new Date(startDate); start.setHours(0,0,0,0);
                const end = new Date(endDate); end.setHours(23,59,59,999);
                return invDate >= start && invDate <= end;
            });
            setInvoices(filteredData);
        } catch (err) {
            toast.error('Không thể tải danh sách hóa đơn VAT.');
            setError('Lỗi tải dữ liệu.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchInvoices();
    }, [filterStatus, startDate, endDate]);

    const handleMarkAsSent = async (invoiceId: number) => {
        if (!window.confirm("Bạn có chắc chắn muốn tạo và gửi email hóa đơn này?")) return;
        setIsSendingId(invoiceId);
        try {
            await axiosInstance.put(`/api/vatinvoices/${invoiceId}/status`, 1, {
                 headers: { 'Content-Type': 'application/json' }
            });
            
            toast.success("Đã gửi hóa đơn VAT thành công!");
            await fetchInvoices();
        } catch (err: any) {
            toast.error(err.response?.data || 'Gửi hóa đơn thất bại.');
        } finally {
            setIsSendingId(null); // Tắt loading
        }
    };

    const getStatusText = (status: InvoiceStatus) => {
        switch (status) {
            case InvoiceStatus.Requested: return 'Đã yêu cầu';
            case InvoiceStatus.Sent: return 'Đã gửi';
            default: return 'Không rõ';
        }
    };

    // Hàm format tiền (QUAN TRỌNG)
    const formatCurrency = (amount: number) => {
         return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    };

    if (isLoading && invoices.length === 0) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;

    return (
        // <Card className="mt-4">
        <Card className="mt-4 h-100 shadow-sm">
            <Card.Header>
                <Row className="align-items-center">
                    <Col md={6}>
                        <h2 className="mb-md-0 mb-2">Quản lý Hóa đơn VAT</h2>
                    </Col>
                    <Col lg={9}>
                        <div className="d-flex flex-wrap justify-content-lg-end gap-2 align-items-center">
                            <div className="d-flex align-items-center">
                                <span className="me-2 small text-muted">Từ:</span>
                                <DatePicker selected={startDate} onChange={(d: Date | null) => d && setStartDate(d)} className="form-control form-control-sm" dateFormat="dd/MM/yyyy" />
                            </div>
                            <div className="d-flex align-items-center">
                                <span className="me-2 small text-muted">Đến:</span>
                                <DatePicker selected={endDate} onChange={(d: Date | null) => d && setEndDate(d)} className="form-control form-control-sm" dateFormat="dd/MM/yyyy" />
                            </div>
                            <div className="d-flex align-items-center">
                                <span className="me-2 small text-muted">Trạng thái:</span>
                                <Form.Select size="sm" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{width: '150px'}}>
                                    <option value="0">Chưa gửi</option>
                                    <option value="1">Đã gửi</option>
                                    <option value="all">Tất cả</option>
                                </Form.Select>
                            </div>
                            <Button size="sm" variant="primary" onClick={fetchInvoices}>
                                <i className="bi bi-arrow-repeat"></i> Tải lại
                            </Button>
                        </div>
                    </Col>
                </Row>
            </Card.Header>
            <Card.Body className="p-0" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
                {isLoading ? (
                    <div className="text-center p-5"><Spinner animation="border" /></div>
                ) : error ? (
                    <Alert variant="danger" className="m-3">{error}</Alert>
                ) : (
                    <Table striped bordered hover responsive className="mb-0">
                        <thead className="bg-light sticky-top" style={{zIndex: 1}}> 
                            <tr>
                                <th>ID</th>
                                <th>Order</th>
                                <th>Bàn</th>
                                <th className="text-end">Tổng tiền</th>
                                <th>Công ty</th>
                                <th>MST</th>
                                <th>Email</th>
                                <th>Ngày yêu cầu</th>
                                <th>Trạng thái</th>
                                <th>Hành động</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.length > 0 ? (
                                invoices.map((invoice) => (
                                    <tr key={invoice.vatInvoiceId}>
                                        <td>{invoice.vatInvoiceId}</td>
                                        <td>{invoice.orderId}</td>
                                        <td>{invoice.order?.tableName ?? 'N/A'}</td>
                                        <td className="text-end fw-bold">{formatCurrency(invoice.order?.totalAmount ?? 0)}</td>
                                        <td style={{maxWidth: '200px'}} className="text-truncate" title={invoice.companyName}>{invoice.companyName}</td>
                                        <td>{invoice.taxId}</td>
                                        <td style={{maxWidth: '150px'}} className="text-truncate" title={invoice.customerEmail}>{invoice.customerEmail}</td>
                                        <td>{new Date(invoice.createdAt).toLocaleString('vi-VN')}</td>
                                        <td>
                                            <Badge bg={invoice.status === InvoiceStatus.Requested ? 'warning' : 'success'}>
                                                {getStatusText(invoice.status)}
                                            </Badge>
                                        </td>
                                        <td>
                                            {invoice.status === InvoiceStatus.Requested && (
                                                <Button 
                                                    variant="primary" 
                                                    size="sm"
                                                    onClick={() => handleMarkAsSent(invoice.vatInvoiceId)}
                                                    disabled={isSendingId === invoice.vatInvoiceId}
                                                >
                                                    {isSendingId === invoice.vatInvoiceId ? <Spinner size="sm"/> : 'Gửi'}
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan={10} className="text-center text-muted py-4">Không có dữ liệu trong khoảng thời gian này.</td></tr>
                            )}
                        </tbody>
                    </Table>
                )}
            </Card.Body>
        </Card>
    );
};

export default VatManagementPage;