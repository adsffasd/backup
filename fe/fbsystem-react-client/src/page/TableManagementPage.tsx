import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { TableDto, TableCreateDto } from "../types";
import axiosInstance from "../api/axiosInstance";
import { Alert, Button, Card, Spinner, Table, Form, Modal as BootstrapModal, Row, Col } from "react-bootstrap";
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { useAuthStore } from '../stores/authStore';


const TableManagementPage = () => {
    const [tables, setTables] = useState<TableDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [selectedStatus, setSelectedStatus] = useState<string>('all');

    const [showModal, setShowModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingTable, setEditingTable] = useState<TableDto | null>(null);
    const [formData, setFormData] = useState<TableCreateDto>({name: ''});

    const { userInfo } = useAuthStore();
    const isAdmin = userInfo?.roles.includes('Admin');

    const [showReserveModal, setShowReserveModal] = useState(false);
    const [showInfoModal, setShowInfoModal] = useState(false);
    const [selectedTable, setSelectedTable] = useState<TableDto | null>(null);

    const [reserveForm, setReserveForm] = useState({
        customerName: '', phoneNumber: '', reservationTime: new Date(), guestCount: 2, email: ''
    });

    const fetchTables = async () => {
        setIsLoading(true);
        setError(null);
        try{
            const response = await axiosInstance.get<TableDto[]>('/api/tables');
            setTables(response.data);
        }catch(err){
            setError("Không thể tải danh sách bàn");
        }finally{
            setIsLoading(false);
        }
    };
    useEffect(()=> {
        fetchTables();
    }, []);

    const handleShowAddModal = () => {
        setEditingTable(null);
        setFormData({ name: '' });
        setShowModal(true);
    };

    const handleShowEditModal = (table: TableDto) => {
        setEditingTable(table);
        setFormData({name: table.name});
        setShowModal(true);
    };

    const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        setFormData({ name: e.target.value });
    };

    const handleSave = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try{
            if(editingTable){
                await axiosInstance.put(`/api/tables/${editingTable.tableId}`,formData);
                toast.success("Cập nhật bàn thành công!");
            }else{
                await axiosInstance.post('/api/tables', formData);
                toast.success("Thêm bàn mới thành công!");
            }
            setShowModal(false);
            await fetchTables();
        }catch (err: any) {
            const errorMessage = err.response?.data || (editingTable ? 'Sửa bàn thất bại!' : 'Thêm bàn thất bại!');
            toast.error(errorMessage);
        }finally{
            setIsSaving(false);
        }
    };

    const handleDelete = async (tableId: number) => {
        if(window.confirm('Bạn có chắc chắn muốn xóa bàn này?.')){
            try{
                await axiosInstance.delete(`/api/tables/${tableId}`);
                toast.success("Xóa bàn thành công.");
                await fetchTables();
            } catch (err: any) {
                const errorMessage = err.response?.data || 'Xóa bàn thất bại!';
                toast.error(errorMessage);
            }
        }
    };

    const handleToggleAvailability = async (table: TableDto) => {
        const newStatus = !table.isAvailable;
        setTables(prevTables => 
            prevTables.map(t => 
                t.tableId === table.tableId ? { ...t, isAvailable: newStatus } : t
            )
        );
        try {
            await axiosInstance.patch(`/api/tables/${table.tableId}/toggle-availability`);
            toast.success(`Đã ${newStatus ? 'hiển thị' : 'ẩn'} ${table.name}.`); 
        } catch (err: any) {
            toast.error(err.response?.data || 'Thay đổi trạng thái thất bại!'); 
            setTables(prevTables => 
                prevTables.map(t => 
                    t.tableId === table.tableId ? { ...t, isAvailable: !newStatus } : t 
                )
            );
        }
    };

    const filteredTables = tables.filter(table => {
        return selectedStatus === 'all' || table.status === parseInt(selectedStatus);
    });

    const handleOpenReserve = (table: TableDto) => {
        setSelectedTable(table);
        setReserveForm({ 
            customerName: '', phoneNumber: '', reservationTime: new Date(new Date().getTime() + 30*60000), guestCount: 2, email: '' 
        });
        setShowReserveModal(true);
    };

    const handleReserveSubmit = async () => {
        if (!selectedTable) return;
        try {
            await axiosInstance.post(`/api/tables/${selectedTable.tableId}/reserve`, {
                ...reserveForm, reservationTime: reserveForm.reservationTime
            });
            toast.success("Đặt bàn thành công!");
            setShowReserveModal(false);
            fetchTables(); // Tải lại danh sách để thấy bàn đổi màu
        } catch (err: any) { toast.error(err.response?.data?.message || "Lỗi đặt bàn"); }
    };

    const handleViewInfo = (table: TableDto) => {
        setSelectedTable(table);
        setShowInfoModal(true);
    };

    const handleCancelReserve = async () => {
        if (!selectedTable) return;
        if (!window.confirm("Hủy đặt bàn này?")) return;
        try {
            await axiosInstance.post(`/api/tables/${selectedTable.tableId}/unreserve`);
            toast.success("Đã hủy đặt.");
            setShowInfoModal(false);
            fetchTables();
        } catch (err) { toast.error("Lỗi hủy."); }
    };

    if(isLoading) return <Spinner animation="border" />
    if(error) return <Alert variant="danger">{error}</Alert>

    return (
        <Card className="mt-4">
            <Card.Header>
                <Row className="align-items-center">
                    <Col md={5}>
                        <h2 className="mb-md-0 mb-2">Quản lý Bàn</h2>
                    </Col>
                    <Col md={7}>
                        <div className="d-flex justify-content-end">
                            <Form.Select
                                className="me-2"
                                style={{maxWidth: '200px' }}
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                            >
                                <option value="all">Tất cả trạng thái</option>
                                <option value="0">Trống</option>
                                <option value="1">Đang phục vụ</option>
                                <option value="2">Đã đặt trước</option>
                            </Form.Select>
                            <Button variant="primary" onClick={handleShowAddModal}>+ Thêm mới</Button>
                        </div>
                    </Col>
                </Row>
            </Card.Header>
            <Card.Body>
                <Table striped bordered hover responsive>
                    <thead>
                        <tr>
                            <th>Tên bàn</th>
                            <th>Trạng thái vận hành</th>
                            <th>Trạng thái hiển thị</th>
                            <th>Hành động</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredTables.map((table) => (
                            <tr key={table.tableId} className={!table.isAvailable ? 'table-secondary' : ''}>
                                <td>{table.name}</td>
                                <td>
                                    <span className={`badge bg-${table.status === 0 ? 'success' : table.status === 1 ? 'warning' : 'info'}`}>
                                      {table.status === 0 ? 'Trống' : table.status === 1 ? 'Đang phục vụ' : 'Đã đặt trước'}
                                    </span>
                                    {/* {table.status === 2 && (
                                        <div className="mt-1 small text-muted">
                                            <div>{table.reservationName}</div>
                                            <div>{new Date(table.reservationTime!).toLocaleString('vi-VN', {hour:'2-digit', minute:'2-digit'})}</div>
                                        </div>
                                    )} */}
                                </td>
                                <td>
                                    <Form.Check 
                                        type="switch"
                                        id={`table-switch-${table.tableId}`}
                                        label={table.isAvailable ? 'Đang hiển thị' : 'Đã ẩn'}
                                        checked={table.isAvailable}
                                        onChange={() => handleToggleAvailability(table)}
                                        disabled={table.status === 1}
                                    />
                                </td>
                                <td>
                                    <Button variant="outline-secondary" size="sm" className="me-1" 
                                        onClick={() => handleShowEditModal(table)}>
                                        Sửa
                                    </Button>
                                    <Button variant="outline-danger" size="sm" className="me-1"
                                        onClick={() => handleDelete(table.tableId)} disabled={table.status !== 0}>
                                        Xóa
                                    </Button>
                                    {table.status === 0 && isAdmin && (
                                        <Button size="sm" variant="outline-warning" className="me-1" onClick={() => handleOpenReserve(table)}>
                                             Đặt bàn
                                        </Button>
                                    )}
                                    {table.status === 2 && isAdmin && (
                                        <Button size="sm" variant="outline-info" onClick={() => handleViewInfo(table)}>
                                            <i className="bi bi-info-circle"></i>
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </Card.Body>

            <BootstrapModal show={showModal} onHide={() => setShowModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>{editingTable ? 'Sửa tên Bàn' : 'Thêm Bàn'}</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSave}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên Bàn</Form.Label>
                            <Form.Control type="text" name="name" value={formData.name} onChange={handleInputChange} required />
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
            <BootstrapModal show={showReserveModal} onHide={() => setShowReserveModal(false)}>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Đặt bàn - {selectedTable?.name}</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên khách <span className="text-danger">*</span></Form.Label>
                            <Form.Control 
                                value={reserveForm.customerName} 
                                onChange={e => setReserveForm({...reserveForm, customerName: e.target.value})} 
                            />
                        </Form.Group>
                        
                        <Form.Group className="mb-3">
                            <Form.Label>SĐT <span className="text-danger">*</span></Form.Label>
                            <Form.Control 
                                value={reserveForm.phoneNumber} 
                                onChange={e => setReserveForm({...reserveForm, phoneNumber: e.target.value})} 
                            />
                        </Form.Group>

                        {/* --- THÊM Ô NHẬP EMAIL VÀO ĐÂY --- */}
                        <Form.Group className="mb-3">
                            <Form.Label>Email (Gửi xác nhận)</Form.Label>
                            <Form.Control 
                                type="email" 
                                placeholder="khachhang@example.com"
                                value={reserveForm.email} 
                                onChange={e => setReserveForm({...reserveForm, email: e.target.value})} 
                            />
                        </Form.Group>
                        {/* --------------------------------- */}

                        <Row>
                            <Col>
                                <Form.Label>Giờ đến</Form.Label>
                                <DatePicker 
                                    selected={reserveForm.reservationTime} 
                                    onChange={(d:Date|null) => d && setReserveForm({...reserveForm, reservationTime: d})} 
                                    showTimeSelect 
                                    dateFormat="Pp" 
                                    className="form-control" 
                                />
                            </Col>
                            <Col>
                                <Form.Label>Số khách</Form.Label>
                                <Form.Control 
                                    type="number" 
                                    value={reserveForm.guestCount} 
                                    onChange={e => setReserveForm({...reserveForm, guestCount: parseInt(e.target.value)})} 
                                />
                            </Col>
                        </Row>
                    </Form>
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    <Button variant="secondary" onClick={() => setShowReserveModal(false)}>Hủy</Button>
                    <Button variant="primary" onClick={handleReserveSubmit}>Xác nhận</Button>
                </BootstrapModal.Footer>
            </BootstrapModal>

            <BootstrapModal show={showInfoModal} onHide={() => setShowInfoModal(false)}>
                <BootstrapModal.Header closeButton><BootstrapModal.Title>Thông tin - {selectedTable?.name}</BootstrapModal.Title></BootstrapModal.Header>
                <BootstrapModal.Body>
                    {selectedTable && (
                        <div>
                            <p><strong>Khách:</strong> {selectedTable.reservationName}</p>
                            <p><strong>SĐT:</strong> {selectedTable.reservationPhone}</p>
                            <p><strong>Giờ:</strong> {new Date(selectedTable.reservationTime!).toLocaleString('vi-VN')}</p>
                        </div>
                    )}
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    <Button variant="danger" onClick={handleCancelReserve}>Hủy đặt bàn (Trả về trống)</Button>
                    <Button variant="secondary" onClick={() => setShowInfoModal(false)}>Đóng</Button>
                </BootstrapModal.Footer>
            </BootstrapModal>
        </Card>
    );
};

export default TableManagementPage;