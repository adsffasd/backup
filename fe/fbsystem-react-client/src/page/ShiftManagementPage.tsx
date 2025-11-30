import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { ShiftCreateDto, ShiftDto } from "../types";
import axiosInstance from "../api/axiosInstance";
import { Alert, Button, Card, Modal as BootstrapModal, Spinner, Table, Form, Row, Col } from "react-bootstrap";
import { toast } from 'react-toastify';


const ShiftManagementPage = () =>{
    const [shifts, setShifts] = useState<ShiftDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [showModal, setShowModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingShift, setEditingShift] = useState<ShiftDto | null>(null);
    const [formData, setFormData] = useState<ShiftCreateDto>({name: '', startTime: '07:00', endTime: '15:00'});

    const fetchShifts = async () => {
        setIsLoading(true);
        setError(null);
        try{
            const response = await axiosInstance.get<ShiftDto[]>('/api/shifts');
            setShifts(response.data);
        }catch(err){
            setError('Không thể tải danh sách ca làm việc');
        }finally{
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchShifts();
    }, []);

    const handleShowAddModal = () => {
        setEditingShift(null);
        setFormData({ name: '', startTime: '07:00', endTime: '15:00'});
        setShowModal(true);
    };

    const handleShowEditModal = (shift: ShiftDto) => {
        setEditingShift(shift);
        setFormData({
            name: shift.name,
            startTime: shift.startTime.substring(0, 5),
            endTime: shift.endTime.substring(0, 5)
        });
        setShowModal(true);
    };

    const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value}));
    };

    const handleSave = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try{
            const payload = {
                ...formData,
                startTime: `${formData.startTime}:00`,
                endTime: `${formData.endTime}:00`,
            };
            if(editingShift){
                await axiosInstance.put(`/api/shifts/${editingShift.shiftId}`, payload);
                toast.success("Cập nhật ca làm việc thành công!");
            }else{
                await axiosInstance.post('/api/shifts', payload);
                toast.success("Thêm ca làm việc mới thành công!");
            }
            setShowModal(false);
            await fetchShifts();
        }catch (err: any) {
            const errorMessage = err.response?.data || (editingShift ? 'Sửa ca làm việc thất bại!' : 'Thêm ca làm việc thất bại!');
            toast.error(errorMessage);
        }finally{
            setIsSaving(false);
        }
    };

    const handleDelete = async (shiftId: number) => {
        if(window.confirm('Bạn có chắc chắn muốn xóa ca làm việc này không?')){
            try{
                await axiosInstance.delete(`/api/shifts/${shiftId}`);
                toast.success("Xóa ca làm việc thành công.");
                await fetchShifts();
            }catch(err:any){
                const errorMessage = err.response?.data || 'Xóa ca làm việc thất bại!';
                toast.error(errorMessage);
            }
        }
    };
    
    if(isLoading) return <Spinner animation="border" />
    if(error) return <Alert variant="danger">{error}</Alert>

    return (
        <Card className="mt-4">
            <Card.Header>
                <div className="d-flex justify-content-between align-items-center">
                    <h2 className="mb-0">Quản lý Ca làm việc</h2>
                    <Button variant="primary" onClick={handleShowAddModal}>+ Thêm Ca làm</Button>
                </div>
            </Card.Header>
            <Card.Body>
                <Table striped bordered hover responsive>
                    <thead>
                        <tr>
                            <th>Tên ca</th>
                            <th>Giờ bắt đầu</th>
                            <th>Giờ kết thúc</th>
                            <th>Hành động</th>
                        </tr>
                    </thead>
                    <tbody>
                        {shifts.map((shift) => (
                            <tr key={shift.shiftId}>
                                <td>{shift.name}</td>
                                <td>{shift.startTime}</td>
                                <td>{shift.endTime}</td>
                                <td>
                                    <Button variant="outline-secondary" size="sm" className="me-2" 
                                        onClick={() => handleShowEditModal(shift)}>Sửa
                                    </Button>
                                    <Button variant="outline-danger" size="sm" onClick={() => handleDelete(shift.shiftId)}>
                                        Xóa
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </Card.Body>
            <BootstrapModal show={showModal} onHide={() => setShowModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>{editingShift ? 'Sửa Ca làm việc' : 'Thêm Ca làm việc mới'}</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSave}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên ca</Form.Label>
                            <Form.Control type="text" name="name" value={formData.name} onChange={handleInputChange} required />
                        </Form.Group>
                        <Row>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Giờ bắt đầu</Form.Label>
                                    <Form.Control type="time" name="startTime" value={formData.startTime} onChange={handleInputChange} required />
                                </Form.Group>
                            </Col>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Giờ kết thúc</Form.Label>
                                    <Form.Control type="time" name="endTime" value={formData.endTime} onChange={handleInputChange} required />
                                </Form.Group>
                            </Col>
                        </Row>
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

export default ShiftManagementPage;