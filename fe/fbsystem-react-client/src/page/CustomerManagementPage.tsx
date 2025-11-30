import { useEffect, useState } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import type { CustomerDto, CustomerCreateUpdateDto } from '../types';
import axiosInstance from '../api/axiosInstance';
import { Table, Spinner, Alert, Card, Form, Col, Row, Button, Modal as BootstrapModal } from 'react-bootstrap';
import { toast } from 'react-toastify';

const CustomerManagementPage = () => {
    // State cho dữ liệu gốc
    const [customers, setCustomers] = useState<CustomerDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // State cho lọc và tìm kiếm
    const [searchTerm, setSearchTerm] = useState('');

    // State cho Modal
    const [showModal, setShowModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState<CustomerDto | null>(null);
    const [formData, setFormData] = useState<CustomerCreateUpdateDto>({ 
        fullName: '', 
        phoneNumber: '', 
        email: '' 
    });

    const fetchCustomers = async () => {
        setIsLoading(true);
        setError(null);
        try {
            // Gọi API GET /api/customers
            const response = await axiosInstance.get<CustomerDto[]>('/api/customers', {
                params: { search: searchTerm } 
            });
            setCustomers(response.data);
            if (response.data.length === 0 && searchTerm.trim() !== '') {
                toast.info(`Không tìm thấy khách hàng nào với từ khóa "${searchTerm}".`);
            }
        } catch (err) {
            setError('Không thể tải danh sách khách hàng.');
            toast.error('Không thể tải danh sách khách hàng.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []); // Chỉ chạy 1 lần

    // Hàm xử lý khi gõ vào ô input
    const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Hàm xử lý khi bấm nút "Lưu" (cho cả Thêm và Sửa)
    const handleSave = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            if (editingCustomer) {
                // Chế độ Sửa
                await axiosInstance.put(`/api/customers/${editingCustomer.customerId}`, formData);
                toast.success("Cập nhật khách hàng thành công!");
            } else {
                // Chế độ Thêm mới
                await axiosInstance.post('/api/customers', formData);
                toast.success("Thêm khách hàng mới thành công!");
            }
            setShowModal(false);
            await fetchCustomers(); // Tải lại danh sách
        } catch (err: any) {
            toast.error(err.response?.data || (editingCustomer ? 'Sửa thất bại!' : 'Thêm thất bại!'));
        } finally {
            setIsSaving(false);
        }
    };
    
    // Hàm mở Modal cho Thêm mới
    const handleShowAddModal = () => {
        setEditingCustomer(null);
        setFormData({ fullName: '', phoneNumber: '', email: '' });
        setShowModal(true);
    };

    // Hàm mở Modal cho Sửa
    const handleShowEditModal = (customer: CustomerDto) => {
        setEditingCustomer(customer);
        setFormData({ 
            fullName: customer.fullName, 
            phoneNumber: customer.phoneNumber || '', 
            email: customer.email || '' 
        });
        setShowModal(true);
    };

    // Logic lọc (phía client)
    const filteredCustomers = customers.filter(customer =>
        (customer.fullName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (customer.phoneNumber?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    if (isLoading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;

    return (
        <Card className="mt-4">
            <Card.Header>
                <Row className="align-items-center">
                    <Col lg={4}>
                        <h2 className="mb-lg-0 mb-2">Quản lý Khách hàng</h2>
                    </Col>
                    <Col lg={8}>
                        <div className="d-flex justify-content-end">
                            <Form.Control
                                type="text"
                                placeholder="Tìm theo Tên, SĐT..."
                                className="me-2"
                                style={{ maxWidth: '300px' }}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <Button variant="primary" onClick={handleShowAddModal}>+ Thêm mới</Button>
                        </div>
                    </Col>
                </Row>
            </Card.Header>
            <Card.Body>
                <Table striped bordered hover responsive>
                    <thead>
                        <tr>
                            <th>Tên Khách hàng</th>
                            <th>Số điện thoại</th>
                            <th>Email</th>
                            <th>Điểm tích lũy</th>
                            <th>Hành động</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredCustomers.map((customer) => (
                            <tr key={customer.customerId}>
                                <td className="fw-bold">{customer.fullName}</td>
                                <td>{customer.phoneNumber || 'N/A'}</td>
                                <td>{customer.email || 'N/A'}</td>
                                <td className="text-center">{customer.loyaltyPoints}</td>
                                <td>
                                    <Button 
                                        variant="outline-secondary" 
                                        size="sm"
                                        onClick={() => handleShowEditModal(customer)}
                                    >
                                        Sửa
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </Card.Body>

            {/* Modal Thêm/Sửa Khách hàng */}
            <BootstrapModal show={showModal} onHide={() => setShowModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>{editingCustomer ? 'Sửa Khách hàng' : 'Thêm Khách hàng mới'}</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSave}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên đầy đủ</Form.Label>
                            <Form.Control type="text" name="fullName" value={formData.fullName} onChange={handleInputChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Số điện thoại</Form.Label>
                            <Form.Control type="tel" name="phoneNumber" value={formData.phoneNumber || ''} onChange={handleInputChange} />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Email</Form.Label>
                            <Form.Control type="email" name="email" value={formData.email || ''} onChange={handleInputChange} />
                        </Form.Group>
                        
                        <div className="d-flex justify-content-end mt-4">
                            <Button variant="secondary" onClick={() => setShowModal(false)} className="me-2">Hủy</Button>
                            <Button variant="primary" type="submit" disabled={isSaving}>
                                {isSaving ? 'Đang lưu...' : 'Lưu'}
                            </Button>
                        </div>
                    </Form>
                </BootstrapModal.Body>
            </BootstrapModal>
        </Card>
    );
};

export default CustomerManagementPage;