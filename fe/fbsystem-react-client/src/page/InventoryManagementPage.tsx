import { useEffect, useState} from 'react';
import type { MenuItemDto, CategoryDto, StockUpdateDto } from '../types';
import axiosInstance from '../api/axiosInstance';
import { Table, Spinner, Alert, Card, Form, Col, Row, InputGroup, Button, Badge } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { useAuthStore } from '../stores/authStore';
import * as signalR from '@microsoft/signalr';

interface EditableStockItem extends MenuItemDto {
  isEditing: boolean; 
  editValue: string;  
}

const InventoryManagementPage = () => {
    // State cho dữ liệu gốc
    const [menuItems, setMenuItems] = useState<EditableStockItem[]>([]);
    const [categories, setCategories] = useState<CategoryDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // State cho lọc và tìm kiếm
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    const { token } = useAuthStore();

    const fetchData = async () => {
        if (menuItems.length === 0) setIsLoading(true);
        setError(null);
        try {
            // Lấy cả hai danh sách món ăn và danh mục
            const [menuItemsRes, categoriesRes] = await Promise.all([
                axiosInstance.get<MenuItemDto[]>('/api/menuitems'),
                axiosInstance.get<CategoryDto[]>('/api/categories'),
            ]);
            
            // Chuyển đổi MenuItemDto thành EditableStockItem
            const editableItems = menuItemsRes.data.map(item => ({
                ...item,
                isEditing: false,
                editValue: item.stockQuantity.toString(),
            }));
            
            setMenuItems(editableItems);
            setCategories(categoriesRes.data);
        } catch (err) {
            setError('Không thể tải dữ liệu tồn kho.');
            toast.error('Không thể tải dữ liệu tồn kho.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.Warning)
            .build();

        connection.on("UpdateStock", (updates: StockUpdateDto[]) => {
            console.log("SignalR Inventory: Nhận cập nhật kho", updates);
            
            setMenuItems(currentItems => {
                return currentItems.map(item => {
                    const update = updates.find(u => u.menuItemId === item.menuItemId);
                    if (update) {
                        return { 
                            ...item, 
                            stockQuantity: update.stockQuantity,
                            isAvailable: update.stockQuantity > 0, 
                            editValue: item.isEditing ? item.editValue : update.stockQuantity.toString()
                        };
                    }
                    return item;
                });
            });
        });

        const startTimeout = setTimeout(async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    console.log("SignalR Inventory: Đã kết nối.");
                    await connection.invoke("JoinGroup", "POS"); 
                }
            } catch (err) { console.error(err); }
        }, 100);

        return () => {
            clearTimeout(startTimeout);
            connection.off("UpdateStock");
            connection.stop().catch(() => {});
        };
    }, [token]);

    const handleStockChange = (itemId: number, value: string) => {
        setMenuItems(currentItems => 
            currentItems.map(item => 
                item.menuItemId === itemId ? { ...item, editValue: value, isEditing: true } : item
            )
        );
    };

    // Hàm xử lý khi bấm nút "Lưu"
    const handleSaveStock = async (itemId: number) => {
        const itemToSave = menuItems.find(item => item.menuItemId === itemId);
        if (!itemToSave) return;

        const newStockQuantity = parseInt(itemToSave.editValue, 10);
        if (isNaN(newStockQuantity) || newStockQuantity < 0) {
            toast.error("Số lượng tồn kho phải là một số không âm.");
            return;
        }

        try {
            // Gọi API PATCH mới mà chúng ta đã tạo
            await axiosInstance.patch(`/api/menuitems/${itemId}/stock`, newStockQuantity, {
                headers: { 'Content-Type': 'application/json' } 
            });
            
            setMenuItems(currentItems =>
                currentItems.map(item =>
                    item.menuItemId === itemId 
                    ? { 
                        ...item, 
                        stockQuantity: newStockQuantity, 
                        isAvailable: newStockQuantity > 0,  
                        isEditing: false, 
                        editValue: newStockQuantity.toString()
                      } 
                    : item
                )
            );
            toast.success(`Đã cập nhật tồn kho: ${itemToSave.name}`);
        } catch (err: any) {
            toast.error(err.response?.data || 'Cập nhật tồn kho thất bại.');
        }
    };

    const filteredMenuItems = menuItems.filter(item => {
        const matchesCategory = selectedCategory === 'all' || item.categoryId === parseInt(selectedCategory);
        const matchesSearchTerm = item.name.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesCategory && matchesSearchTerm;
    });

    if (isLoading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;

    return (
        <Card className="mt-4">
            <Card.Header>
                <Row className="align-items-center">
                    <Col lg={4}>
                        <h2 className="mb-lg-0 mb-2">Quản lý Tồn kho</h2>
                    </Col>
                    <Col lg={8}>
                        <div className="d-flex justify-content-end">
                            <Form.Select
                                className="me-2"
                                style={{ maxWidth: '200px' }}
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
                                placeholder="Tìm theo tên món..."
                                className="me-2"
                                style={{ maxWidth: '250px' }}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </Col>
                </Row>
            </Card.Header>
            <Card.Body>
                <Table striped bordered hover responsive>
                    <thead>
                        <tr>
                            <th>Tên Món ăn</th>
                            <th>Danh mục</th>
                            <th>Hiện đang bán</th>
                            <th>Tồn kho hiện tại</th>
                            <th style={{ minWidth: '150px' }}>Cập nhật tồn kho</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredMenuItems.map((item) => (
                            <tr key={item.menuItemId}>
                                <td>{item.name}</td>
                                <td>{item.categoryName}</td>
                                <td>
                                    <Badge bg={item.isAvailable ? 'success' : 'secondary'}>
                                        {item.isAvailable ? 'Đang bán' : 'Tạm ngưng'}
                                    </Badge>
                                </td>
                                <td className="fw-bold">{item.stockQuantity}</td>
                                <td>
                                    <InputGroup>
                                        <Form.Control
                                            type="number"
                                            value={item.editValue}
                                            onChange={(e) => handleStockChange(item.menuItemId, e.target.value)}
                                            min={0}
                                        />
                                        <Button 
                                            variant="outline-primary"
                                            onClick={() => handleSaveStock(item.menuItemId)}
                                            disabled={!item.isEditing} // Chỉ cho bấm "Lưu" khi có thay đổi
                                        >
                                            Lưu
                                        </Button>
                                    </InputGroup>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </Card.Body>
        </Card>
    );
};

export default InventoryManagementPage;