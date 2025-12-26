import { useEffect, useState, useRef } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import type { CategoryDto, MenuItemDto, MenuItemDetailDto, MenuItemUpdateDto, MenuItemCreateDto } from '../types';
import axiosInstance from '../api/axiosInstance';
import { Form, Alert, Button, Card, Col, Row, Spinner, Tab, Table, Tabs, Modal as BootstrapModal } from 'react-bootstrap';
import CategoryManager from '../components/CategoryManager';
import { toast } from 'react-toastify';


const MenuManagementPage = () => {
    const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
    const [categories, setCategories] = useState<CategoryDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    //tìm
    const [searchTerm, setSearchTerm] = useState('');
    //lọc category
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    const [showMenuItemModal, setShowMenuItemModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingMenuItem, setEditingMenuItem] = useState<MenuItemDto | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    
    type FormDataType = Partial<MenuItemCreateDto & MenuItemUpdateDto>;

    const [menuItemFormData, setMenuItemFormData] = useState<FormDataType>({
        name: '',
        price: 0,
        stockQuantity: 0,
        isAvailable: true,
        categoryId: 0
    });

    const fetchData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const [menuItemsResponse, categoriesResponse] = await Promise.all([
                axiosInstance.get<MenuItemDto[]>('/api/menuitems'),
                axiosInstance.get<CategoryDto[]>('/api/categories'),
            ]);
            setMenuItems(menuItemsResponse.data);
            setCategories(categoriesResponse.data);
        } catch (err) {
            setError('Không thể tải dữ liệu thực đơn.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleShowAddModal = () => {
        setEditingMenuItem(null);
        setMenuItemFormData({
            name: '',
            description: '',
            price: 0,
            stockQuantity: 0,
            isAvailable: true,
            categoryId: categories.length > 0 ? categories[0].categoryId : 0,
        });
        setShowMenuItemModal(true);
    };

    const handleShowEditModal = async (item: MenuItemDto) => {
        setEditingMenuItem(item);
        try {
            const response = await axiosInstance.get<MenuItemDetailDto>(`/api/menuitems/${item.menuItemId}`);
            const detail = response.data;
            setMenuItemFormData({
                name: detail.name,
                description: detail.description,
                price: detail.price,
                isAvailable: detail.isAvailable,
                categoryId: detail.categoryId,
                stockQuantity: detail.stockQuantity,
            });
            setShowMenuItemModal(true);
        } catch (err) {
            alert('Không thể tải chi tiết món ăn!');
        }
    };

    const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const processedValue =
            type === 'checkbox'
                ? (e.target as HTMLInputElement).checked
                : type === 'number'
                ? parseFloat(value) || 0
                : value;
        setMenuItemFormData((prev) => ({ ...prev, [name]: processedValue }));
    };

    const handleSave = async (event: FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            if (editingMenuItem) {
                await axiosInstance.put(`/api/menuitems/${editingMenuItem.menuItemId}`, menuItemFormData);
                toast.success("Cập nhật món ăn thành công!");
            } else {
                await axiosInstance.post('/api/menuitems', menuItemFormData);
                toast.success("Thêm món mới thành công!");
            }
            setShowMenuItemModal(false);
            await fetchData();
        } catch (err: any) {
            const errorMessage = err.response?.data || (editingMenuItem ? 'Sửa thất bại!' : 'Thêm thất bại!');
            toast.error(errorMessage);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (menuItemId: number) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa món ăn này? Lưu ý: Món ăn có trong hóa đơn sẽ không thể xóa.')) {
            try {
                await axiosInstance.delete(`/api/menuitems/${menuItemId}`);
                toast.success("Xóa món ăn thành công.");
                await fetchData();
            } catch (err: any) {
                const errorMessage = err.response?.data || 'Xóa món ăn thất bại!';
                toast.error(errorMessage);
            }
        }
    };

    const filteredMenuItems = menuItems.filter((item) =>{
        const matchesCategory = selectedCategory === 'all' || item.categoryId === parseInt(selectedCategory);
        const matchesSearchTerm = item.name.toLowerCase().includes(searchTerm.toLowerCase())

        return matchesCategory && matchesSearchTerm;
    });

    const handleImportClick = () => fileInputRef.current?.click();

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        
        // Check đuôi file .xlsx
        if (!file.name.match(/\.(xlsx|xls)$/)) {
            toast.error("Chỉ chấp nhận file Excel (.xlsx)");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);
        const toastId = toast.loading("Đang nhập thực đơn...");

        try {
            const response = await axiosInstance.post('/api/menuitems/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            const { message, errors } = response.data;
            const hasErrors = errors && errors.length > 0;

            if (hasErrors) {
                toast.update(toastId, { render: `${message} (Có lỗi)`, type: "warning", isLoading: false, autoClose: 5000 });
                setTimeout(() => alert("Chi tiết lỗi:\n\n" + errors.join("\n")), 500);
            } else {
                toast.update(toastId, { render: message, type: "success", isLoading: false, autoClose: 3000 });
            }

            // Tải lại cả Danh mục và Món ăn (vì có thể vừa tạo danh mục mới)
            fetchData();

        } catch (err: any) {
            toast.update(toastId, { render: "Lỗi import.", type: "error", isLoading: false, autoClose: 3000 });
        } finally {
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    if (isLoading) return <Spinner animation="border" />;
    if (error) return <Alert variant="danger">{error}</Alert>;

    return (
        <>
            <Tabs defaultActiveKey="menu-items" id="menu-management-tabs" className="mb-3">
                <Tab eventKey="menu-items" title="Quản lý Món ăn">
                    <Card>
                        <Card.Header>
                            <Row className="align-items-center">
                                <Col md={4}>
                                    <h3 className="mb-md-0 mb-2">Danh sách Món ăn</h3>
                                </Col>
                                <Col md={8}>
                                    <div className="d-flex justify-content-end">
                                        <Form.Select
                                            className="me-2"
                                            style={{maxWidth: '200px'}}
                                            value={selectedCategory}
                                            onChange={(e) => setSelectedCategory(e.target.value)}
                                        >
                                            <option value="all">Tất cả danh mục</option>
                                            {categories.map(cat => (
                                                <option key={cat.categoryId} value={cat.categoryId}>
                                                    {cat.name}
                                                </option>
                                            ))}
                                        </Form.Select>
                                        <Form.Control
                                            type="text"
                                            placeholder="Tìm tên món ăn..."
                                            className="me-2"
                                            style={{ maxWidth: '250px' }}
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                        />
                                        <Button variant="primary" onClick={handleShowAddModal} className="me-2">+ Thêm mới</Button>
                                        <input type="file" hidden ref={fileInputRef} onChange={handleFileChange} accept=".xlsx, .xls" />
                                        <Button variant="success" onClick={handleImportClick}>
                                            Import Excel
                                        </Button>
                                    </div>
                                </Col>
                            </Row>
                        </Card.Header>
                        <Card.Body>
                            <Table striped bordered hover responsive>
                                <thead>
                                    <tr>
                                        <th>Tên món ăn</th>
                                        <th>Danh mục</th>
                                        <th>Giá</th>
                                        <th>Trạng thái</th>
                                        <th>Hành động</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredMenuItems.map((item) => (
                                        <tr key={item.menuItemId}>
                                            <td>{item.name}</td>
                                            <td>{item.categoryName}</td>
                                            <td>{item.price.toLocaleString('vi-VN')}đ</td>
                                            <td>
                                                <span className={`badge bg-${item.isAvailable ? 'success' : 'secondary'}`}>
                                                    {item.isAvailable ? 'Đang bán' : 'Tạm ngưng'}
                                                </span>
                                            </td>
                                            <td>
                                                <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => handleShowEditModal(item)}>Sửa</Button>
                                                <Button variant="outline-danger" size="sm" onClick={() => handleDelete(item.menuItemId)}>Xóa</Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Tab>
                <Tab eventKey="categories" title="Quản lý Danh mục">
                    <CategoryManager/>
                </Tab>
            </Tabs>
            <BootstrapModal show={showMenuItemModal} onHide={() => setShowMenuItemModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>{editingMenuItem ? 'Sửa Món ăn' : 'Thêm Món ăn mới'}</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSave}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên món ăn</Form.Label>
                            <Form.Control type="text" name="name" value={menuItemFormData.name} onChange={handleInputChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Mô tả</Form.Label>
                            <Form.Control as="textarea" rows={3} name="description" value={menuItemFormData.description || ''} onChange={handleInputChange} />
                        </Form.Group>
                        <Row>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Giá</Form.Label>
                                    <Form.Control type="number" name="price" value={menuItemFormData.price} onChange={handleInputChange} required min={0} />
                                </Form.Group>
                            </Col>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Tồn kho</Form.Label>
                                    <Form.Control type="number" name="stockQuantity" value={menuItemFormData.stockQuantity} onChange={handleInputChange} required min={0} />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Form.Group className="mb-3">
                            <Form.Label>Danh mục</Form.Label>
                            <Form.Select name="categoryId" value={menuItemFormData.categoryId} onChange={handleInputChange} required>
                                <option value={0} disabled>-- Chọn danh mục --</option>
                                {categories.map((cat) => (
                                    <option key={cat.categoryId} value={cat.categoryId}>{cat.name}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                        <Form.Check
                            type="switch"
                            id="is-available-switch"
                            label="Đang bán"
                            name="isAvailable"
                            checked={menuItemFormData.isAvailable}
                            onChange={handleInputChange}
                            className="mb-3"
                        />
                        <div className="d-flex justify-content-end">
                            <Button variant="secondary" onClick={() => setShowMenuItemModal(false)} className="me-2">Hủy</Button>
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

export default MenuManagementPage;