import { useNavigate, useParams } from "react-router-dom"
import type { CategoryDto, CustomerDto, MenuItemDto, OrderCreateDto, OrderDto, OrderItemCreateDto, StockUpdateDto, TableDto } from "../types";
import { useEffect, useMemo, useState } from "react";
import axiosInstance from "../api/axiosInstance";
import { Alert, Badge, Button, Card, Col, Container, Form, InputGroup, ListGroup, Row, Spinner, Modal as BootstrapModal } from "react-bootstrap";
import { useAuthStore } from "../stores/authStore";
import { toast } from 'react-toastify';
import { OrderStatus } from '../types';
import * as signalR from '@microsoft/signalr';


const SERVICE_CHARGE_RATE = 0.05; // 5%
const VAT_RATE = 0.08; // 8%

interface CartItem extends MenuItemDto{
    quantity: number;
    notes: string;
}

const OrderPage = () => {
    const { tableId} = useParams();
    const navigate = useNavigate();
    const { userInfo, token } = useAuthStore();

    const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
    const [categories, setCategories] = useState<CategoryDto[]>([]);

    const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');

    const [cart, setCart] = useState<CartItem[]>([]);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [tableInfo, setTableInfo] = useState<TableDto | null>(null);

    const [currentOrder, setCurrentOrder] = useState<OrderDto | null>(null);
    const [isSendingOrder, setIsSendingOrder] = useState(false);

    const [showCustomerModal, setShowCustomerModal] = useState(false);
    const [customerSearchTerm, setCustomerSearchTerm] = useState('');
    const [searchedCustomers, setSearchedCustomers] = useState<CustomerDto[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<CustomerDto | null>(null);

    const fetchData = async () => {
        setIsLoading(true);
        setError(null);
        const currentTableId = parseInt(tableId || '0');
        if (!currentTableId) {
             setError("ID Bàn không hợp lệ.");
             setIsLoading(false);
             return;
        }

        try {
            const [menuItemsRes, categoriesRes, tableRes, currentOrderRes] = await Promise.all([
                axiosInstance.get<MenuItemDto[]>('/api/menuitems'),
                axiosInstance.get<CategoryDto[]>('/api/categories'),
                axiosInstance.get<TableDto>(`/api/tables/${currentTableId}`),
                axiosInstance.get<OrderDto | null>('/api/orders/open', { params: { tableId: currentTableId } }) 
            ]);

            setMenuItems(menuItemsRes.data);
            setCategories(categoriesRes.data);
            setTableInfo(tableRes.data);
            setCurrentOrder(currentOrderRes.data); // Lưu order đang mở nếu có
            setCart([]); // Luôn reset giỏ hàng tạm khi tải lại dữ liệu

            if (currentOrderRes.data) {
                if (currentOrderRes.data.customerId) {
                    // Tải thông tin khách hàng đã được gán
                    try {
                        const customerRes = await axiosInstance.get<CustomerDto>(`/api/customers/${currentOrderRes.data.customerId}`);
                        setSelectedCustomer(customerRes.data);
                    } catch (custErr) {
                        console.error("Không tìm thấy khách hàng đã gán", custErr);
                    }
                }
            }

            if (categoriesRes.data.length > 0) {
                setActiveCategoryId(categoriesRes.data[0].categoryId);
            }
        } catch (err) {
            setError('Không thể tải dữ liệu.');
            console.error("Lỗi fetchData:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [tableId]);

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.None)
            .build();

        // Lắng nghe sự kiện UpdateStock
        connection.on("UpdateStock", (updates: StockUpdateDto[]) => {
            // console.log("SignalR: Cập nhật tồn kho", updates);
            setMenuItems(currentItems => {
                return currentItems.map(item => {
                    const update = updates.find(u => u.menuItemId === item.menuItemId);
                    if (update) {
                        return { 
                            ...item, 
                            stockQuantity: update.stockQuantity,
                            isAvailable: update.stockQuantity > 0 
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

    const handleAddToCart = (item: MenuItemDto) => {
        if (!item.isAvailable || item.stockQuantity <= 0) {
            toast.error("Món này đã hết hàng!");
            return;
        }
        // ------------------------------

        setCart(prevCart => {
            const existingItem = prevCart.find(cartItem => cartItem.menuItemId === item.menuItemId);
            if (existingItem) {
                if (existingItem.quantity >= item.stockQuantity) {
                    // alert(`Số lượng tồn kho của món "${item.name}" không đủ.`);
                    toast.warn(`Số lượng tồn kho của món "${item.name}" không đủ.`); // <-- THAY THẾ
                    return prevCart;
                }
                return prevCart.map(cartItem =>
                    cartItem.menuItemId === item.menuItemId
                        ? { ...cartItem, quantity: cartItem.quantity + 1 }
                        : cartItem
                );
            } else {
                return [...prevCart, { ...item, quantity: 1, notes: '' }];
            }
        });
    };

    const handleQuantityChange = (menuItemId: number, amount: number) => {
        setCart(prevCart =>
            prevCart.map(item =>
                item.menuItemId === menuItemId
                    ? { ...item, quantity: Math.max(1, item.quantity + amount) }
                    : item
            )
        );
    };

    const handleRemoveFromCart = (menuItemId: number) => {
        setCart(prevCart => prevCart.filter(item => item.menuItemId !== menuItemId));
    };

    const handleNoteChange = (menuItemId: number, notes: string) => {
        setCart(prevCart =>
            prevCart.map(item =>
                item.menuItemId === menuItemId ? { ...item, notes } : item
            )
        );
    };

    const newItemsTotal = useMemo(() => {
        return cart.reduce((total, item) => total + item.price * item.quantity, 0);
    }, [cart]);
    const totalAmount = (currentOrder?.totalAmount || 0) + newItemsTotal;

    const handleSearchCustomers = async () => {
        if (customerSearchTerm.trim() === '') {
            setSearchedCustomers([]);
            return;
        }
        try {
            const response = await axiosInstance.get<CustomerDto[]>('/api/customers', {
                params: { search: customerSearchTerm }
            });
            setSearchedCustomers(response.data);
        } catch (err) {
            toast.error("Tìm khách hàng thất bại.");
        }
    };

    const handleSelectCustomer = (customer: CustomerDto) => {
        setSelectedCustomer(customer);
        setShowCustomerModal(false);
        setCustomerSearchTerm('');
        setSearchedCustomers([]);
    };

    const pricingDetails = useMemo(() => {
        let subtotal = currentOrder?.subtotal ?? 0;
        let discountPercent = currentOrder?.discountPercent ?? 0;
        let pointsToRedeem = 0; 

        const newItemsSubtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
        subtotal += newItemsSubtotal; 

        if (!currentOrder && selectedCustomer && selectedCustomer.loyaltyPoints > 0) {
            const calculatedPercent = Math.floor(selectedCustomer.loyaltyPoints / 100);

            discountPercent = calculatedPercent / 100.0;

            if (discountPercent > 0.20) discountPercent = 0.20;

            pointsToRedeem = Math.floor(discountPercent * 100) * 100;
        }
        const discountAmount = subtotal * discountPercent;
        const subtotalAfterDiscount = subtotal - discountAmount;
        const serviceChargeAmount = subtotalAfterDiscount * SERVICE_CHARGE_RATE;
        const vatAmount = (subtotalAfterDiscount + serviceChargeAmount) * VAT_RATE;
        const totalAmount = subtotalAfterDiscount + serviceChargeAmount + vatAmount;

        return {
            subtotal,
            discountPercent,
            discountAmount,
            serviceChargeAmount,
            vatAmount,
            totalAmount,
            pointsToRedeem 
        };
    }, [cart, currentOrder, selectedCustomer]);

    const handleSendOrder = async () => {
        if (cart.length === 0) {
            toast.warn("Vui lòng chọn ít nhất một món ăn mới.");
            return;
        }
        setIsSendingOrder(true);

        try {
            const itemsToSend: OrderItemCreateDto[] = cart.map(item => ({
                menuItemId: item.menuItemId,
                quantity: item.quantity,
                notes: item.notes
            }));

            if (currentOrder) {
                await axiosInstance.post(`/api/orders/${currentOrder.orderId}/items`, itemsToSend);
                 toast.success("Đã thêm món vào order thành công!");
            } else {
                const orderPayload: OrderCreateDto = {
                    tableId: parseInt(tableId!),
                    orderItems: itemsToSend,
                    customerId: selectedCustomer?.customerId,
                    discountPercent: pricingDetails.discountPercent, // Gửi %
                    pointsToRedeem: pricingDetails.pointsToRedeem   // Gửi số điểm
                };
                const response = await axiosInstance.post<OrderDto>('/api/orders', orderPayload);
                toast.success(`Đã tạo Order #${response.data.orderId} thành công!`);
            }

            await fetchData(); // Tải lại toàn bộ dữ liệu

        } catch (err: any) {
            toast.error(err.response?.data?.message || err.response?.data || "Gửi order thất bại.");
        } finally {
            setIsSendingOrder(false);
        }
    };

    const handleBack = () => {
        const isAdminOrManager = userInfo?.roles.includes('Admin') || userInfo?.roles.includes('Quản lý');
        navigate(isAdminOrManager ? '/pos' : '/');
    };

    const filteredMenuItems = menuItems.filter(item => {
        const matchesCategory = activeCategoryId === null || item.categoryId === activeCategoryId;
        const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    // console.log("Dữ liệu Categories trong state:", categories);

    if (isLoading) return <Spinner animation="border" />;
    const displayError = error; 
    if (displayError) return <Alert variant="danger">{displayError}</Alert>;

    return (
        <Container fluid className="p-3">
            <Row>
                <Col md={2}>
                    <h4 className="mb-3">Danh mục</h4>
                    <ListGroup>
                        <ListGroup.Item
                            action
                            active={activeCategoryId === null}
                            onClick={() => setActiveCategoryId(null)}
                        >
                            Tất cả
                        </ListGroup.Item>
                        {categories.map(cat => (
                            <ListGroup.Item
                                key={cat.categoryId}
                                action
                                active={cat.categoryId === activeCategoryId}
                                onClick={() => setActiveCategoryId(cat.categoryId)}
                            >
                                {cat.name}
                            </ListGroup.Item>
                        ))}
                    </ListGroup>
                </Col>
                <Col md={7}>
                    <h4 className="mb-3">Thực đơn</h4>
                    <InputGroup className="mb-3">
                        <Form.Control
                            placeholder="Tìm món ăn..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </InputGroup>
                    <Row xs={1} sm={2} lg={3} className="g-3" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
                        {filteredMenuItems.map(item => {
                            // Biến để kiểm tra hết hàng
                            const isOutOfStock = !item.isAvailable || item.stockQuantity <= 0;

                            return (
                                <Col key={item.menuItemId}>
                                    <Card 
                                        className={`h-100 ${isOutOfStock ? 'bg-light text-muted' : 'shadow-sm'}`} // Làm mờ nếu hết hàng
                                        style={{ cursor: isOutOfStock ? 'not-allowed' : 'pointer' }}
                                        onClick={() => handleAddToCart(item)} // Hàm handleAddToCart đã được cập nhật
                                    >
                                        <Card.Body>
                                            <Card.Title>{item.name}</Card.Title>
                                            <Card.Text className="mb-1">{item.price.toLocaleString('vi-VN')}đ</Card.Text>
                                            {/* HIỂN THỊ SỐ LƯỢNG TỒN KHO */}
                                            <Badge pill bg={isOutOfStock ? 'danger' : 'secondary'}>
                                                {isOutOfStock ? 'Hết hàng' : `Còn: ${item.stockQuantity}`}
                                            </Badge>
                                        </Card.Body>
                                    </Card>
                                </Col>
                            );
                        })}
                    </Row>
                </Col>
                <Col md={3}>
                    <Card>
                        <Card.Header>
                            <Card.Title>
                                Hóa đơn - {tableInfo?.name || tableId}
                                {currentOrder && <small className="text-muted"> (Order #{currentOrder.orderId})</small>}
                            </Card.Title>
                        </Card.Header>
                        <Card.Body style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                            <Card className="mb-3 bg-light">
                                <Card.Body className="p-2">
                                    {selectedCustomer ? (
                                        <div>
                                            <small className="text-muted d-block">Khách hàng:</small>
                                            <div className="d-flex justify-content-between align-items-center">
                                                <span className="fw-bold">{selectedCustomer.fullName}</span>
                                                {/* Chỉ cho phép đổi khách hàng nếu Order CHƯA được tạo */}
                                                {!currentOrder && (
                                                    <Button variant="link" size="sm" onClick={() => setShowCustomerModal(true)}>Đổi</Button>
                                                )}
                                            </div>
                                            <small>{selectedCustomer.phoneNumber}</small>
                                        </div>
                                    ) : (
                                        <Button 
                                            variant="outline-primary" 
                                            size="sm" 
                                            className="w-100" 
                                            onClick={() => setShowCustomerModal(true)}
                                            disabled={!!currentOrder} // Không cho gán khách nếu order đã tạo
                                        >
                                            <i className="bi bi-person-plus me-2"></i>
                                            Chọn Khách hàng
                                        </Button>
                                    )}
                                </Card.Body>
                            </Card>
                            {currentOrder && currentOrder.orderItems.length > 0 && (
                                <>
                                    <h6 className="text-muted">ĐÃ GỬI BẾP/BAR</h6>
                                    <ListGroup variant="flush" className="mb-3">
                                        {currentOrder.orderItems.map(item => (
                                            <ListGroup.Item key={item.orderItemId} className="py-2">
                                                <div>{item.quantity} x {item.menuItemName}</div>
                                                {item.notes && <small className="text-danger fst-italic">Ghi chú: {item.notes}</small>}
                                            </ListGroup.Item>
                                        ))}
                                    </ListGroup>
                                </>
                            )}
                            
                            {/* PHẦN 2: CÁC MÓN MỚI CHỌN (TRONG GIỎ HÀNG TẠM) */}
                            {cart.length > 0 && (
                                <>
                                    <h6 className="text-primary">MÓN MỚI CHỌN</h6>
                                    <ListGroup variant="flush">
                                        {cart.map(item => (
                                            <ListGroup.Item key={item.menuItemId} className="py-3">
                                                <div className="d-flex justify-content-between">
                                                    <span className="fw-bold">{item.name}</span>
                                                    <span className="fw-bold">{(item.price * item.quantity).toLocaleString('vi-VN')}đ</span>
                                                </div>
                                                <div className="d-flex align-items-center mt-2">
                                                    <Button size="sm" variant="outline-secondary" onClick={() => handleQuantityChange(item.menuItemId, -1)}>-</Button>
                                                    <span className="mx-2">{item.quantity}</span>
                                                    <Button size="sm" variant="outline-secondary" onClick={() => handleQuantityChange(item.menuItemId, 1)}>+</Button>
                                                    <Button variant="link" className="text-danger ms-auto p-0" onClick={() => handleRemoveFromCart(item.menuItemId)}>
                                                        <i className="bi bi-trash-fill"></i>
                                                    </Button>
                                                </div>
                                                <Form.Control 
                                                    as="textarea"
                                                    rows={1}
                                                    placeholder="Thêm ghi chú..."
                                                    value={item.notes}
                                                    onChange={(e) => handleNoteChange(item.menuItemId, e.target.value)}
                                                    className="mt-2"
                                                />
                                            </ListGroup.Item>
                                        ))}
                                    </ListGroup>
                                </>
                            )}

                            {/* Trường hợp không có gì cả */}
                            {!currentOrder && cart.length === 0 && (
                                <p className="text-muted text-center mt-5">Chưa có món nào được chọn.</p>
                            )}

                        </Card.Body>
                        <Card.Footer>
                            <ListGroup variant="flush" className="mb-3">
                                <ListGroup.Item className="d-flex justify-content-between p-1">
                                    <span>Tiền hàng (Subtotal):</span>
                                    <span>{pricingDetails.subtotal.toLocaleString('vi-VN')}đ</span>
                                </ListGroup.Item>

                                {/* SỬA LỖI: Chỉ hiển thị nếu có giảm giá */}
                                {pricingDetails.discountAmount > 0 && (
                                    <ListGroup.Item className="d-flex justify-content-between p-1 text-danger">
                                        {/* SỬA LỖI: Lấy discountPercent từ pricingDetails */}
                                        <span>Giảm giá ({ (pricingDetails.discountPercent * 100).toFixed(0) } %):</span>
                                        <span>- {pricingDetails.discountAmount.toLocaleString('vi-VN')}đ</span>
                                    </ListGroup.Item>
                                )}

                                <ListGroup.Item className="d-flex justify-content-between p-1">
                                    <span>Phí phục vụ (5%):</span>
                                    <span>+ {pricingDetails.serviceChargeAmount.toLocaleString('vi-VN')}đ</span>
                                </ListGroup.Item>
                                <ListGroup.Item className="d-flex justify-content-between p-1">
                                    <span>VAT (8%):</span>
                                    <span>+ {pricingDetails.vatAmount.toLocaleString('vi-VN')}đ</span>
                                </ListGroup.Item>
                            </ListGroup>

                            <div className="d-flex justify-content-between">
                                <h5 className="fw-bold">Tổng cộng:</h5>
                                <h5 className="fw-bold text-danger">{pricingDetails.totalAmount.toLocaleString('vi-VN')}đ</h5>
                            </div>

                            <div className="d-grid gap-2 mt-3">
                                <Button variant="secondary" onClick={handleBack} disabled={isSendingOrder}>
                                    Quay lại
                                </Button>
                                {pricingDetails.pointsToRedeem > 0 && (
                                    <Alert variant="info" className="p-2 text-center small">
                                        Khách hàng sẽ dùng <strong>{pricingDetails.pointsToRedeem}</strong> điểm cho lần này.
                                    </Alert>
                                )}
                                <Button variant="primary" onClick={handleSendOrder} disabled={isSendingOrder || cart.length === 0}>
                                    {isSendingOrder ? 'Đang gửi...' : (currentOrder ? 'Gửi thêm món' : 'Gửi Order')}
                                </Button>
                            </div>
                        </Card.Footer>
                    </Card>
                </Col>
            </Row>
            <BootstrapModal show={showCustomerModal} onHide={() => setShowCustomerModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Tìm Khách hàng</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <InputGroup className="mb-3">
                        <Form.Control
                            placeholder="Nhập SĐT hoặc Tên Khách hàng..."
                            value={customerSearchTerm}
                            onChange={(e) => setCustomerSearchTerm(e.target.value)}
                        />
                        <Button variant="primary" onClick={handleSearchCustomers}>Tìm</Button>
                    </InputGroup>
                    <ListGroup style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        {searchedCustomers.length > 0 ? (
                            searchedCustomers.map(cust => (
                                <ListGroup.Item 
                                    key={cust.customerId} 
                                    action 
                                    onClick={() => handleSelectCustomer(cust)}
                                >
                                    <div className="fw-bold">{cust.fullName}</div>
                                    <small className="text-muted">{cust.phoneNumber}</small>
                                </ListGroup.Item>
                            ))
                        ) : (
                            <ListGroup.Item disabled>Không tìm thấy kết quả.</ListGroup.Item>
                        )}
                    </ListGroup>
                </BootstrapModal.Body>
            </BootstrapModal>
        </Container>
    );
};

export default OrderPage;