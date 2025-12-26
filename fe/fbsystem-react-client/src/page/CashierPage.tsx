import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
//useRef
import { Form,Spinner, Card, Row, Col, ListGroup, Button, Container, Table, Dropdown, Modal as BootstrapModal, InputGroup, Alert, Badge } from 'react-bootstrap';
import type { CustomerCreateUpdateDto, CustomerDto, OrderDto, OrderItemDto, PaymentCreateDto, QrCodeDto, ShiftReportDto, VatInvoiceCreateDto } from '../types'; // Cần OrderDto để hiển thị danh sách
import { PaymentMethod } from '../types';
import axiosInstance from '../api/axiosInstance';
import { useAuthStore } from '../stores/authStore';

import jsPDF from 'jspdf';
import 'jspdf-autotable';
import autoTable from 'jspdf-autotable';
import { toast } from 'react-toastify';
// import { useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import * as signalR from '@microsoft/signalr';
import { useNavigate } from "react-router-dom";

interface jsPDFWithAutoTable extends jsPDF {
    autoTable: (options: any) => jsPDF;
}

const formatDateForApi = (date: Date) => {
     return date.toISOString().split('T')[0];
}

const CashierPage = () => {
    // const navigate = useNavigate();
    const [openOrders, setOpenOrders] = useState<OrderDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<OrderDto | null>(null); 

    const [showReportModal, setShowReportModal] = useState(false);
    const [shiftReport, setShiftReport] = useState<ShiftReportDto | null>(null);
    const [isEndingShift, setIsEndingShift] = useState(false);
    const [isConfirmingClockOut, setIsConfirmingClockOut] = useState(false);

    const [showCustomerSearchModal, setShowCustomerSearchModal] = useState(false);
    const [showCustomerAddModal, setShowCustomerAddModal] = useState(false);
    const [customerSearchTerm, setCustomerSearchTerm] = useState('');
    const [searchedCustomers, setSearchedCustomers] = useState<CustomerDto[]>([]);
    const [customerFormData, setCustomerFormData] = useState<CustomerCreateUpdateDto>({
        fullName: '',
        phoneNumber: '',
        email: ''
    });
    const [isSavingCustomer, setIsSavingCustomer] = useState(false);

    const [showQrModal, setShowQrModal] = useState(false);
    const [qrData, setQrData] = useState<QrCodeDto | null>(null);
    const [isGeneratingQr, setIsGeneratingQr] = useState(false);

    // const qrCodeRef = useRef<HTMLCanvasElement>(null);
    const { userInfo, clearToken, token } = useAuthStore();

    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyOrders, setHistoryOrders] = useState<OrderDto[]>([]);
    const [historyStartDate, setHistoryStartDate] = useState(new Date());
    const [historyEndDate, setHistoryEndDate] = useState(new Date());
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);

    const [showVatModal, setShowVatModal] = useState(false);
    const [vatFormData, setVatFormData] = useState<Omit<VatInvoiceCreateDto, 'orderId'>>({
        companyName: '',
        taxId: '',
        companyAddress: '',
        customerEmail: ''
    });
    const [isSaving, setIsSaving] = useState(false);

    const [selectedOrderIdForVat, setSelectedOrderIdForVat] = useState<number | null>(null);
    const navigate = useNavigate();

    const fetchOpenOrders = async () => {
        try {
            const response = await axiosInstance.get<OrderDto[]>('/api/orders', {
                params: { status: 0 } // Chỉ lấy Order đang mở (Open)
            });
            setOpenOrders(response.data);
        } catch (err) {
            toast.error('Không thể tải danh sách hóa đơn cần thanh toán.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const initData = async () => {
            await fetchOpenOrders();
            setIsLoading(false); 
        };
        initData();
    }, []);

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.None) 
            .build();

        connection.on("RefreshOrders", () => {
            console.log("SignalR: Có đơn mới, đang tải lại...");
            fetchOpenOrders(); 
        });

        const startTimeout = setTimeout(async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    console.log("SignalR Cashier: Đã kết nối.");
                    await connection.invoke("JoinGroup", "Cashier");
                }
            } catch (err) { console.error("SignalR Error:", err); }
        }, 100);

        return () => {
            clearTimeout(startTimeout);
            connection.off("RefreshOrders");
            connection.stop().catch(() => {});
        };
    }, [token]);

    const handleSelectOrder = async (orderId: number) => {
        // Tối ưu: Nếu đang chọn lại order cũ thì không cần gọi API
        if (selectedOrder?.orderId === orderId) return;

         try {
            const response = await axiosInstance.get<OrderDto>(`/api/orders/${orderId}`);
            setSelectedOrder(response.data);
        } catch (error) {
             toast.error('Không thể tải chi tiết hóa đơn.');
             setSelectedOrder(null);
        }
    };

    const handlePayment = async (method: PaymentMethod) => {
        if (!selectedOrder) return;

        if (method === PaymentMethod.Cash) {
            if (!window.confirm(`Xác nhận thanh toán ${selectedOrder.totalAmount.toLocaleString('vi-VN')}đ bằng Tiền mặt?`)) {
                return; 
            }
        }

        setIsProcessingPayment(true);
        const orderIdToProcess = selectedOrder.orderId; // Lưu lại ID
        const orderTableName = selectedOrder.tableName;

        const paymentPayload: PaymentCreateDto = {
            orderId: selectedOrder.orderId,
            amount: selectedOrder.totalAmount,
            paymentMethod: method
        };

        try {
            await axiosInstance.post('/api/payments', paymentPayload);
            toast.success(
                <div>
                    <p className="mb-1">Thanh toán thành công cho {orderTableName}!</p>
                    <Button 
                        size="sm" 
                        variant="light" 
                        onClick={() => handleShowVatModal(orderIdToProcess)}
                    >
                        Xuất Hóa đơn VAT
                    </Button>
                </div>, 
                { autoClose: 10000 } // Tăng thời gian hiển thị
            );

            setSelectedOrder(null);
            await fetchOpenOrders(); 

        } catch (err: any) {
             const errorMessage = err.response?.data?.message || err.response?.data || 'Thanh toán thất bại.';
             toast.error(errorMessage);
        } finally {
             setIsProcessingPayment(false);
        }
    };

    
    const handlePrintBill = async () => {
        if (!selectedOrder) {
            toast.warn("Vui lòng chọn một hóa đơn để in.");
            return;
        }

        const orderToPrint = { ...selectedOrder };

        const doc = new jsPDF() as jsPDFWithAutoTable;

        try {
            // Đường dẫn tới file font trong thư mục 'public'
            const fontUrl = '/fonts/Roboto-Regular.ttf'; 
            const response = await fetch(fontUrl);
            if (!response.ok) {
                throw new Error("Không thể tải font");
            }
            const fontBlob = await response.blob();
            
            // Đọc font dưới dạng Base64
            const reader = new FileReader();
            await new Promise<void>((resolve, reject) => {
                reader.onloadend = () => {
                    try {
                        const fontData = (reader.result as string).split(',')[1];
                        // Đăng ký font với jsPDF
                        doc.addFileToVFS('Roboto-Regular.ttf', fontData);
                        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
                        doc.setFont('Roboto'); // Đặt làm font mặc định
                        resolve();
                    } catch (e) {
                        reject(e);
                    }
                };
                reader.onerror = reject;
                reader.readAsDataURL(fontBlob);
            });
            
        } catch (fontError) {
            console.error("Lỗi tải font:", fontError);
            alert("Không thể tải font, file PDF có thể bị lỗi tiếng Việt.");
            // Vẫn tiếp tục dù lỗi font, nhưng dùng font mặc định
            doc.setFont('helvetica'); 
        }

        autoTable(doc, { theme: 'grid' });

        // --- Thông tin chung ---
        doc.setFont('Roboto', 'normal'); // Dùng font 'Roboto' đã đăng ký
        doc.setFontSize(18);
        doc.text(`HÓA DƠN TẠM TÍNH - ${selectedOrder.tableName}`, 14, 20);

        doc.setFont('Roboto', 'normal');
        doc.setFontSize(11);
        doc.setTextColor(100); 
        doc.text(`Order ID: ${selectedOrder.orderId}`, 14, 30);
        doc.text(`Thời gian: ${new Date(selectedOrder.orderTime).toLocaleString('vi-VN')}`, 14, 35);
        doc.text(`Thu ngân: ${userInfo?.username || 'N/A'}`, 14, 40);

        // --- Bảng chi tiết món ăn ---
        const tableColumn = ["STT", "Tên món", "SL", "Đơn giá", "Thành tiền", "Ghi chú"];
        const tableRows: any[] = [];

        selectedOrder.orderItems.forEach((item, index) => {
            const itemData = [
                index + 1,
                item.menuItemName,
                item.quantity,
                item.priceAtOrder.toLocaleString('vi-VN'),
                (item.priceAtOrder * item.quantity).toLocaleString('vi-VN'),
                item.notes || '',
            ];
            tableRows.push(itemData);
        });

        autoTable(doc, {
            startY: 50,
            head: [tableColumn],
            body: tableRows,
            theme: 'grid', 
            styles: { 
                font: 'Roboto', // Đảm bảo bảng cũng dùng font Roboto
                fontStyle: 'normal', 
                fontSize: 10 
            }, 
            headStyles: { 
                fillColor: [22, 160, 133], 
                halign: 'center',
                font: 'Roboto', // Header cũng dùng Roboto
                fontStyle: 'normal' 
            }, 
            
            // --- SỬA LỖI WIDTH ---
            columnStyles: { 
                 0: { cellWidth: 10, halign: 'center' }, // STT
                 1: { cellWidth: 'auto' }, // Tên món (tự động)
                 2: { cellWidth: 10, halign: 'center' }, // SL
                 3: { cellWidth: 30, halign: 'right' }, // Đơn giá
                 4: { cellWidth: 30, halign: 'right' }, // Thành tiền
                 5: { cellWidth: 40 } // Ghi chú
            }
        });

        // --- Tổng tiền ---
        let finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(12);
        doc.text(
            `Tiền hàng (Subtotal):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `${formatCurrency(orderToPrint.subtotal)}`, 196, finalY, { align: 'right' }
        );
        finalY += 7;

        if (orderToPrint.discountAmount > 0) {
            doc.setTextColor(200, 0, 0); // Màu đỏ
            doc.text(
                `Giảm giá (${(orderToPrint.discountPercent * 100).toFixed(0)} %):`, 140, finalY, { align: 'right' }
            );
            doc.text(
                `- ${formatCurrency(orderToPrint.discountAmount)}`, 196, finalY, { align: 'right' }
            );
            finalY += 7;
            doc.setTextColor(0, 0, 0); // Reset màu
        }

        // 3. Phí phục vụ
        doc.text(
            `Phí phục vụ (5%):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `+ ${formatCurrency(orderToPrint.serviceChargeAmount)}`, 196, finalY, { align: 'right' }
        );
        finalY += 7;

        // 4. VAT
        doc.text(
            `VAT (8%):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `+ ${formatCurrency(orderToPrint.vatAmount)}`, 196, finalY, { align: 'right' }
        );
        finalY += 10; // Dịch xuống nhiều hơn
        
        // 5. Tổng cộng
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(14);
        doc.text(
            `Tổng cộng:`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `${formatCurrency(orderToPrint.totalAmount)}`, 196, finalY, { align: 'right' }
        );

        doc.save(`HoaDonTamTinh_${selectedOrder.tableName}.pdf`);
    };

    const handleShowEndShiftReport = async () => {
        setIsEndingShift(true);
        try {
            // Chỉ gọi API xem trước, không đóng ca
            const response = await axiosInstance.get<ShiftReportDto>('/api/reports/preview');
            setShiftReport(response.data);
            setShowReportModal(true); // Hiển thị Modal
        } catch (err: any) {
            toast.error(err.response?.data?.message || err.response?.data || 'Không thể xem trước báo cáo kết ca.');
        } finally {
            setIsEndingShift(false);
        }
    };

    const handlePrintShiftReport = async () => {
        if (!shiftReport) {
            toast.warn("Chưa có dữ liệu báo cáo để in.");
            return;
        }

        const doc = new jsPDF();

        // --- Tải và nhúng Font Tiếng Việt (Tương tự handlePrintBill) ---
        try {
            const fontUrl = '/fonts/Roboto-Regular.ttf'; 
            const response = await fetch(fontUrl);
            if (!response.ok) throw new Error("Không thể tải font");
            const fontBlob = await response.blob();

            const reader = new FileReader();
            await new Promise<void>((resolve, reject) => {
                reader.onloadend = () => {
                    try {
                        const fontData = (reader.result as string).split(',')[1];
                        doc.addFileToVFS('Roboto-Regular.ttf', fontData);
                        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
                        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal'); // Dùng tạm font regular cho bold
                        doc.setFont('Roboto');
                        resolve();
                    } catch (e) { reject(e); }
                };
                reader.onerror = reject;
                reader.readAsDataURL(fontBlob);
            });

        } catch (fontError) {
            console.error("Lỗi tải font:", fontError);
            doc.setFont('helvetica'); // Dùng font mặc định nếu lỗi
        }

        autoTable(doc, { theme: 'grid' }); // Kích hoạt plugin

        // --- Vẽ nội dung Báo cáo ---
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(18);
        doc.text(`BÁO CÁO KẾT CA`, doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });

        doc.setFont('Roboto', 'normal');
        doc.setFontSize(11);
        doc.text(`Nhân viên: ${shiftReport.cashierName}`, 14, 35);
        doc.text(`Ca làm việc: ${shiftReport.shiftName}`, 14, 42);
        doc.text(`Vào ca: ${new Date(shiftReport.clockInTime).toLocaleString('vi-VN')}`, 14, 49);
        doc.text(`Kết ca: ${shiftReport.clockOutTime ? new Date(shiftReport.clockOutTime).toLocaleString('vi-VN') : 'Đang diễn ra'}`, 14, 56);

        // --- Bảng Doanh thu ---
        const tableColumn = ["Khoản mục", "Số liệu"];
        const tableRows = [
            ["Tổng tiền mặt", `${shiftReport.totalCash.toLocaleString('vi-VN')} đ`],
            ["Tổng chuyển khoản (QR)", `${shiftReport.totalQr.toLocaleString('vi-VN')} đ`],
            ["Tổng số hóa đơn", shiftReport.totalOrders.toString()],
        ];

        autoTable(doc, {
            startY: 65,
            head: [tableColumn],
            body: tableRows,
            theme: 'grid',
            styles: { font: 'Roboto', fontSize: 11 },
            headStyles: { fillColor: [41, 128, 185], font: 'Roboto', fontStyle: 'normal' },
            columnStyles: {
                1: { halign: 'right' },
            }
        });

        // --- Tổng cộng ---
        const finalY = (doc as any).lastAutoTable.finalY;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(14);
        doc.text(
            `TỔNG DOANH THU: ${shiftReport.totalAmount.toLocaleString('vi-VN')} đ`,
            doc.internal.pageSize.getWidth() / 2,
            finalY + 15,
            { align: 'center' }
        );

        // Tải file PDF
        //doc.save(`BaoCaoCa_${shiftReport.cashierName}_${new Date(shiftReport.clockOutTime).toLocaleDateString('vi-VN')}.pdf`);
        doc.save(`BaoCaoCa_${shiftReport.cashierName}.pdf`);
    };

    const handleCancelEndShift = () => {
        setShowReportModal(false);
        setShiftReport(null);
        // Không làm gì cả, Thu ngân quay lại làm việc
    };

    const handleConfirmEndShiftAndLogout = async () => {
        setIsConfirmingClockOut(true);
        try {
            // Gọi API "chấm công về"
            await axiosInstance.post('/api/account/clock-out');
            
            // Nếu thành công, đóng modal và đăng xuất
            setShowReportModal(false);
            setShiftReport(null);
            clearToken();
            window.location.href = '/login'; // Chuyển về trang login
        } catch (err: any) {
            toast.error("Lỗi khi xác nhận kết ca: " + (err.response?.data || err.message));
        } finally {
            setIsConfirmingClockOut(false);
        }
    };

    // const handleLogout = async () => {
    //     try {
    //         // Gọi API chấm công về
    //         await axiosInstance.post('/api/account/clock-out');
    //     } catch (err) {
    //         console.error("Lỗi khi clock-out lúc đăng xuất:", err);
    //     } finally {
    //         clearToken();
    //         window.location.href = '/login';
    //     }
    // };

    const handleShowCustomerSearchModal = () => {
        setShowCustomerSearchModal(true);
        setCustomerSearchTerm('');
        setSearchedCustomers([]);
    };

    const handleCloseCustomerSearchModal = () => {
        setShowCustomerSearchModal(false);
    };

    const handleShowAddCustomerModal = () => {
        setCustomerFormData({ fullName: '', phoneNumber: '', email: '' }); // Reset form
        setShowCustomerAddModal(true); // Mở modal thêm
        setShowCustomerSearchModal(false); // Đóng modal tìm kiếm
    };

    const handleCloseAddCustomerModal = () => {
        setShowCustomerAddModal(false);
        setShowCustomerSearchModal(true); // Mở lại modal tìm kiếm
    };

    const handleCustomerSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
        setCustomerSearchTerm(e.target.value);
    };

    const handleCustomerFormChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setCustomerFormData(prev => ({ ...prev, [name]: value }));
    };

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
            if (response.data.length === 0) {
                toast.info(`Không tìm thấy khách hàng nào với từ khóa "${customerSearchTerm}".`);
            }
        } catch (err) {
            toast.error("Tìm khách hàng thất bại.");
        }
    };

    const handleSaveNewCustomer = async (event: FormEvent) => {
        event.preventDefault();
        setIsSavingCustomer(true);
        try {
            await axiosInstance.post('/api/customers', customerFormData);
            toast.success("Thêm khách hàng mới thành công!");
            setShowCustomerAddModal(false); // Đóng modal thêm
            setShowCustomerSearchModal(true); // Mở lại modal tìm kiếm
            // Tự động tìm lại khách hàng vừa tạo
            setCustomerSearchTerm(customerFormData.phoneNumber || customerFormData.fullName);
            handleSearchCustomers(); 
        } catch (err: any) {
            toast.error(err.response?.data || 'Thêm khách hàng thất bại.');
        } finally {
            setIsSavingCustomer(false);
        }
    };


    const handleShowVatModal = (orderId: number) => {
        setSelectedOrderIdForVat(orderId); // Lưu ID của order cần xuất VAT
        setVatFormData({ // Reset form
            companyName: '',
            taxId: '',
            companyAddress: '',
            customerEmail: ''
        });
        setShowVatModal(true);
    };

    const handleVatInputChange = (e: ChangeEvent<HTMLInputElement>) => {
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
            // (Tùy chọn: Có thể cập nhật lại trạng thái của order đó trên UI để đánh dấu "Đã xuất VAT")
        } catch (err: any) {
            toast.error(err.response?.data || 'Lưu thông tin VAT thất bại.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleShowQrCodeModal = async () => {
        if (!selectedOrder) return;

        setIsGeneratingQr(true);
        setShowQrModal(true);
        try {
            // Gọi API backend để lấy chuỗi QR
            const response = await axiosInstance.get<QrCodeDto>(`/api/payments/qr-code/${selectedOrder.orderId}`);
            setQrData(response.data);
        } catch (err: any) {
            toast.error(err.response?.data || "Không thể tạo mã QR.");
            setShowQrModal(false);
        } finally {
            setIsGeneratingQr(false);
        }
    };

    const handleConfirmQrPayment = () => {
        setShowQrModal(false); // Đóng modal QR
        // Bây giờ mới gọi hàm handlePayment với phương thức QR
        handlePayment(PaymentMethod.QrTransfer); 
    };

    const aggregateOrderItems = (items: OrderItemDto[]): OrderItemDto[] => {
        const groupedMap = new Map<string, OrderItemDto>();

        items.forEach(item => {
            const key = `${item.menuItemId}-${(item.notes || '').trim().toLowerCase()}`;

            if (groupedMap.has(key)) {
                const existing = groupedMap.get(key)!;
                existing.quantity += item.quantity;
            } else {
                groupedMap.set(key, { ...item });
            }
        });

        return Array.from(groupedMap.values());
    };

    const generatePdf = async (order: OrderDto, isQr: boolean = false, qrImageData: string = '') => {
        const doc = new jsPDF() as jsPDFWithAutoTable;
        try {
            const fontUrl = '/fonts/Roboto-Regular.ttf'; 
            const response = await fetch(fontUrl);
            if (!response.ok) throw new Error("Failed to load font");
            const fontBlob = await response.blob();
            const reader = new FileReader();
            await new Promise<void>((resolve) => {
                reader.onloadend = () => {
                    const fontData = (reader.result as string).split(',')[1];
                    doc.addFileToVFS('Roboto-Regular.ttf', fontData);
                    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
                    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
                    doc.setFont('Roboto');
                    resolve();
                };
                reader.readAsDataURL(fontBlob);
            });
        } catch (e) { doc.setFont('helvetica'); }

        autoTable(doc, { theme: 'grid' }); 

        doc.setFont('Roboto', 'bold'); doc.setFontSize(18);
        doc.text(`HOÁ ĐƠN THANH TOÁN - ${order.tableName}`, 14, 20);
        doc.setFont('Roboto', 'normal'); doc.setFontSize(11); doc.setTextColor(100); 
        doc.text(`Order ID: ${order.orderId}`, 14, 30);
        doc.text(`Thời gian: ${new Date(order.orderTime).toLocaleString('vi-VN')}`, 14, 35);
        doc.text(`Thu ngân: ${userInfo?.username || 'N/A'}`, 14, 40);

        // --- SỬ DỤNG DANH SÁCH ĐÃ GỘP ĐỂ IN ---
        const aggregatedItems = aggregateOrderItems(order.orderItems);
        
        const tableRows: any[] = [];
        aggregatedItems.forEach((item, index) => {
             tableRows.push([
                index + 1,
                item.menuItemName,
                item.quantity,
                formatCurrency(item.priceAtOrder),
                formatCurrency(item.priceAtOrder * item.quantity),
                item.notes || '',
            ]);
        });
        
        autoTable(doc, {
            startY: 50,
            head: [["STT", "Tên món", "SL", "Đơn giá", "Thanh tiền", "Ghi chú"]],
            body: tableRows,
            theme: 'grid',
            styles: { font: "Roboto", fontStyle: 'normal', fontSize: 10 }
        });

        // Tổng tiền (không đổi)
        let finalY = (doc as any).lastAutoTable.finalY + 10; 
        doc.setFont('Roboto', 'normal'); doc.setFontSize(12); doc.setTextColor(0, 0, 0);

        doc.text(`Tiền hàng (Subtotal):`, 140, finalY, { align: 'right' });
        doc.text(`${formatCurrency(order.subtotal)}`, 196, finalY, { align: 'right' });
        finalY += 7;

        if (order.discountAmount > 0) {
            doc.setTextColor(200, 0, 0); 
            doc.text(`Giảm giá (${(order.discountPercent * 100).toFixed(0)} %):`, 140, finalY, { align: 'right' });
            doc.text(`- ${formatCurrency(order.discountAmount)}`, 196, finalY, { align: 'right' });
            finalY += 7;
            doc.setTextColor(0, 0, 0); 
        }

        doc.text(`Phí phục vụ (5%):`, 140, finalY, { align: 'right' });
        doc.text(`+ ${formatCurrency(order.serviceChargeAmount)}`, 196, finalY, { align: 'right' });
        finalY += 7;

        doc.text(`VAT (8%):`, 140, finalY, { align: 'right' });
        doc.text(`+ ${formatCurrency(order.vatAmount)}`, 196, finalY, { align: 'right' });
        finalY += 10; 
        
        doc.setFont('Roboto', 'bold'); doc.setFontSize(14);
        doc.text(`Tổng cộng:`, 140, finalY, { align: 'right' });
        doc.text(`${formatCurrency(order.totalAmount)}`, 196, finalY, { align: 'right' });

        if (isQr && qrImageData) {
            finalY += 15;
            doc.setFont('Roboto', 'normal'); doc.setFontSize(11);
            doc.text("Vui lòng quét mã VietQR dưới đây để thanh toán:", 14, finalY);
            doc.addImage(qrImageData, 'PNG', 14, finalY + 5, 60, 60);
        }

        doc.save(`HoaDon_${isQr ? 'QR_' : ''}${order.tableName}.pdf`);
    };

    const handlePrintQrBill = async () => {
        if (!selectedOrder || !qrData) {
            toast.warn("Chưa có dữ liệu hóa đơn hoặc mã QR.");
            return;
        }

        // Lấy ảnh QR từ canvas
        const canvas = document.getElementById('qr-canvas') as HTMLCanvasElement;
        if (!canvas) {
            toast.error("Không tìm thấy mã QR để in.");
            return;
        }
        const qrCodeImageData = canvas.toDataURL('image/png'); // Chuyển canvas thành ảnh PNG

        const doc = new jsPDF() as jsPDFWithAutoTable;
        
        // --- Tải và nhúng Font Tiếng Việt ---
        try {
            // (Copy y hệt logic tải font từ hàm handlePrintBill)
            const fontUrl = '/fonts/Roboto-Regular.ttf'; 
            const response = await fetch(fontUrl);
            if (!response.ok) throw new Error("Không thể tải font");
            const fontBlob = await response.blob();
            const reader = new FileReader();
            await new Promise<void>((resolve, reject) => {
                reader.onloadend = () => {
                    try {
                        const fontData = (reader.result as string).split(',')[1];
                        doc.addFileToVFS('Roboto-Regular.ttf', fontData);
                        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
                        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
                        doc.setFont('Roboto');
                        resolve();
                    } catch (e) { reject(e); }
                };
                reader.onerror = reject;
                reader.readAsDataURL(fontBlob);
            });
        } catch (fontError) {
            console.error("Lỗi tải font:", fontError);
            doc.setFont('helvetica');
        }

        autoTable(doc, { theme: 'grid' }); 

        doc.setFont('Roboto', 'normal');
        doc.setFontSize(18);
        doc.text(`HÓA ĐƠN TẠM TÍNH - ${selectedOrder.tableName}`, 14, 20);
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(11);
        doc.setTextColor(100); 
        doc.text(`Order ID: ${selectedOrder.orderId}`, 14, 30);
        doc.text(`Thời gian: ${new Date(selectedOrder.orderTime).toLocaleString('vi-VN')}`, 14, 35);
        doc.text(`Thu ngân: ${userInfo?.username || 'N/A'}`, 14, 40);


        // --- Vẽ Bảng (giống hệt handlePrintBill) ---
        const tableColumn = ["STT", "Tên món", "SL", "Dơn giá", "Thành tiền", "Ghi chú"];
        const tableRows: any[] = [];
        selectedOrder.orderItems.forEach((item: OrderItemDto, index: number) => {
            const itemData = [
                index + 1,
                item.menuItemName,
                item.quantity,
                item.priceAtOrder.toLocaleString('vi-VN'),
                (item.priceAtOrder * item.quantity).toLocaleString('vi-VN'),
                item.notes || '',
            ];
            tableRows.push(itemData);
        });
        autoTable(doc, {
            startY: 50,
            head: [tableColumn],
            body: tableRows,
            theme: 'grid', 
            styles: { 
                font: 'Roboto', // Đảm bảo bảng cũng dùng font Roboto
                fontStyle: 'normal', 
                fontSize: 10 
            }, 
            headStyles: { 
                fillColor: [22, 160, 133], 
                halign: 'center',
                font: 'Roboto', // Header cũng dùng Roboto
                fontStyle: 'normal' 
            }, 
            
            // --- SỬA LỖI WIDTH ---
            columnStyles: { 
                 0: { cellWidth: 10, halign: 'center' }, // STT
                 1: { cellWidth: 'auto' }, // Tên món (tự động)
                 2: { cellWidth: 10, halign: 'center' }, // SL
                 3: { cellWidth: 30, halign: 'right' }, // Đơn giá
                 4: { cellWidth: 30, halign: 'right' }, // Thành tiền
                 5: { cellWidth: 40 } // Ghi chú
            }
        });

        // --- Vẽ Tổng tiền (giống hệt handlePrintBill) ---
        let finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);

        doc.text(
            `Tiền hàng (Subtotal):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `${formatCurrency(selectedOrder.subtotal)}`, 196, finalY, { align: 'right' }
        );
        finalY += 7;

        if (selectedOrder.discountAmount > 0) {
            doc.setTextColor(200, 0, 0); // Màu đỏ
            doc.text(
                `Giảm giá (${(selectedOrder.discountPercent * 100).toFixed(0)} %):`, 140, finalY, { align: 'right' }
            );
            doc.text(
                `- ${formatCurrency(selectedOrder.discountAmount)}`, 196, finalY, { align: 'right' }
            );
            finalY += 7;
            doc.setTextColor(0, 0, 0); // Reset màu
        }

        doc.text(
            `Phí phục vụ (5%):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `+ ${formatCurrency(selectedOrder.serviceChargeAmount)}`, 196, finalY, { align: 'right' }
        );
        finalY += 7;

        doc.text(
            `VAT (8%):`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `+ ${formatCurrency(selectedOrder.vatAmount)}`, 196, finalY, { align: 'right' }
        );
        finalY += 10;

        doc.setFont('Roboto', 'normal');
        doc.setFontSize(14);
        doc.text(
            `Tổng cộng:`, 140, finalY, { align: 'right' }
        );
        doc.text(
            `${formatCurrency(selectedOrder.totalAmount)}`, 196, finalY, { align: 'right' }
        );

        finalY += 15;

        // --- BƯỚC MỚI: VẼ MÃ QR VÀO PDF ---
        doc.setFont('Roboto', 'normal');
        doc.text("Vui lòng quét mã VietQR dưới đây để thanh toán:", 14, finalY);
        // Thêm ảnh QR (lấy từ canvas) vào PDF
        // (x, y, width, height)
        doc.addImage(qrCodeImageData, 'PNG', 14, finalY + 5, 60, 60);

        // Tải file PDF
        doc.save(`HoaDonQR_${selectedOrder.tableName}.pdf`);
    };

    const handleShowHistoryModal = () => {
        setHistoryOrders([]); // Xóa kết quả cũ
        setHistoryStartDate(new Date()); // Reset ngày
        setHistoryEndDate(new Date());
        setShowHistoryModal(true);
    };

    const handleFetchHistory = async () => {
        setIsLoadingHistory(true);
        try {
            const response = await axiosInstance.get<OrderDto[]>('/api/reports/sales-history', {
                params: {
                    startDate: formatDateForApi(historyStartDate),
                    endDate: formatDateForApi(historyEndDate)
                }
            });
            setHistoryOrders(response.data);
            if (response.data.length === 0) {
                toast.info("Không tìm thấy hóa đơn nào trong khoảng thời gian này.");
            }
        } catch (err) {
            toast.error('Không thể tải báo cáo lịch sử.');
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const handleReprintBill = async (orderSummary: OrderDto) => {
        try {
            const res = await axiosInstance.get<OrderDto>(`/api/orders/${orderSummary.orderId}`);
            generatePdf(res.data);
        } catch { toast.error("Lỗi khi tải chi tiết hóa đơn."); }
    };

    const formatCurrency = (amount: number) => {
         return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    };
    
    if (isLoading) return <Spinner animation="border" />;
    // if (error || paymentError) return <Alert variant="danger">{error || paymentError}</Alert>;

    return (
        <Container fluid className="p-3">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="mb-0">Thu ngân</h2>
                {userInfo && (
                    <Dropdown align="end">
                        <Dropdown.Toggle variant="outline-secondary" id="dropdown-user-cashier" disabled={isEndingShift}>
                            <i className="bi bi-person-circle me-2"></i>
                            {userInfo.username}
                        </Dropdown.Toggle>
                        <Dropdown.Menu>
                            {userInfo.roles.includes('Thu ngân') && (
                                <Dropdown.Item onClick={handleShowEndShiftReport} disabled={isEndingShift}>
                                    <i className="bi bi-clipboard-data me-2"></i>
                                    {isEndingShift ? 'Đang tải...' : 'Kết ca & Báo cáo'}
                                </Dropdown.Item>
                            )}
                            <Dropdown.Item onClick={handleShowCustomerSearchModal}>
                                <i className="bi bi-person-lines-fill me-2"></i>
                                Quản lý Khách hàng
                            </Dropdown.Item>
                            <Dropdown.Item onClick={handleShowHistoryModal}>
                                <i className="bi bi-search me-2"></i>
                                Tra cứu Hóa đơn
                            </Dropdown.Item>
                            <Dropdown.Item onClick={() => navigate('/profile')}>
                                <i className="bi bi-person-badge me-2"></i> Hồ sơ cá nhân
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                )}
            </div>
            <Row>
                <Col md={4}>
                    <Card>
                        <Card.Header><Card.Title as="h4">Hóa đơn chờ thanh toán</Card.Title></Card.Header>
                        <ListGroup variant="flush" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
                            {openOrders.length === 0 && !isLoading ? (
                                <ListGroup.Item>Không có hóa đơn nào.</ListGroup.Item>
                            ) : (
                                openOrders.map(order => (
                                    <ListGroup.Item
                                        key={order.orderId}
                                        action
                                        onClick={() => handleSelectOrder(order.orderId)}
                                        active={selectedOrder?.orderId === order.orderId}
                                    >
                                        <div className="fw-normal">{order.tableName}</div>
                                        <div className="d-flex justify-content-between">
                                            <span>{order.totalAmount.toLocaleString('vi-VN')}đ</span>
                                            <small className="text-muted">
                                                {new Date(order.orderTime).toLocaleTimeString('vi-VN')}
                                            </small>
                                        </div>
                                    </ListGroup.Item>
                                ))
                            )}
                        </ListGroup>
                    </Card>
                </Col>

                <Col md={8}>
                    <Card>
                        <Card.Header><Card.Title as="h4">Chi tiết hóa đơn</Card.Title></Card.Header>
                        <Card.Body>
                             {selectedOrder ? (
                                 <div className="cashier-table-container">
                                    <p><strong>Bàn:</strong> {selectedOrder.tableName}</p>
                                    {/* <p><strong>Tổng tiền:</strong> <span className="fw-bold fs-5 text-danger">{selectedOrder.totalAmount.toLocaleString('vi-VN')}đ</span></p> */}

                                    {/* THÊM NÚT XUẤT VAT KHI ĐÃ THANH TOÁN */}
                                    {/* {selectedOrder.status === 1 && ( // 1 = Paid
                                        <Button 
                                            variant="outline-primary" 
                                            size="sm" 
                                            className="mb-2"
                                            onClick={() => handleShowVatModal(selectedOrder.orderId)}
                                        >
                                            <i className="bi bi-receipt-cutoff me-2"></i>
                                            Nhập thông tin Hóa đơn VAT
                                        </Button>
                                    )} */}

                                    <Table striped bordered size="sm" responsive>
                                         <thead>
                                            <tr>
                                                <th>Món ăn</th>
                                                <th>SL</th>
                                                <th>Đơn giá</th>
                                                <th>Thành tiền</th>
                                                <th>Ghi chú</th>
                                            </tr>
                                         </thead>
                                         <tbody>
                                             {aggregateOrderItems(selectedOrder.orderItems).map(item => (
                                                 <tr key={`${item.menuItemId}-${item.notes}`}>
                                                     <td>{item.menuItemName} {item.notes && <small className="text-danger">({item.notes})</small>}</td>
                                                     <td>{item.quantity}</td>
                                                     <td className="text-end">{formatCurrency(item.priceAtOrder)}</td>
                                                     <td className="text-end">{formatCurrency(item.priceAtOrder * item.quantity)}</td>
                                                 </tr>
                                             ))}
                                         </tbody>
                                     </Table>
                                     <ListGroup className="w-50 ms-auto">
                                        <ListGroup.Item className="d-flex justify-content-between py-1 border-0">
                                            <span>Tiền hàng:</span> <span>{formatCurrency(selectedOrder.subtotal)}</span>
                                        </ListGroup.Item>
                                        {selectedOrder.discountAmount > 0 && (
                                            <ListGroup.Item className="d-flex justify-content-between py-1 border-0 text-danger">
                                                <span>Giảm giá ({(selectedOrder.discountPercent * 100).toFixed(0)}%):</span>
                                                <span>- {formatCurrency(selectedOrder.discountAmount)}</span>
                                            </ListGroup.Item>
                                        )}
                                        <ListGroup.Item className="d-flex justify-content-between py-1 border-0">
                                            <span>Phí PV (5%):</span> <span>+ {formatCurrency(selectedOrder.serviceChargeAmount)}</span>
                                        </ListGroup.Item>
                                        <ListGroup.Item className="d-flex justify-content-between py-1 border-0">
                                            <span>VAT (8%):</span> <span>+ {formatCurrency(selectedOrder.vatAmount)}</span>
                                        </ListGroup.Item>
                                        <ListGroup.Item className="d-flex justify-content-between py-2 border-top mt-2">
                                            <strong className="fs-5">Tổng cộng:</strong>
                                            <strong className="fs-5 text-primary">{formatCurrency(selectedOrder.totalAmount)}</strong>
                                        </ListGroup.Item>
                                    </ListGroup>
                                </div>
                            ) : (
                                <p className="text-muted text-center mt-5">Chọn một hóa đơn để xem chi tiết.</p>
                            )}
                        </Card.Body>
                        <Card.Footer>
                            {selectedOrder && selectedOrder.status === 0 &&(
                                 <div className="d-flex justify-content-end align-items-center">
                                     {/* Gắn hàm handlePayment vào nút */}

                                    <Button
                                         variant="outline-secondary"
                                         className="me-auto"
                                         onClick={handlePrintBill}
                                         disabled={isProcessingPayment}
                                     >
                                         <i className="bi bi-printer me-2"></i>In hóa đơn tạm
                                     </Button>
                                     <Button 
                                         variant="success" 
                                         onClick={() => handlePayment(PaymentMethod.Cash)} 
                                         disabled={isProcessingPayment}
                                     >
                                         {isProcessingPayment ? <Spinner as="span" size="sm" animation="border"/> : 'Tiền mặt'}
                                     </Button>
                                     <Button 
                                         variant="info" 
                                         className="ms-2" 
                                         onClick={handleShowQrCodeModal} // Gọi hàm mở Modal QR
                                         disabled={isProcessingPayment || isGeneratingQr} // Thêm disabled
                                     >
                                          {isGeneratingQr ? 'Đang tạo QR...' : 'QR Code'}
                                     </Button>
                                 </div>
                             )}
                        </Card.Footer>
                    </Card>
                </Col>
            </Row>

            <BootstrapModal show={showReportModal} onHide={handleCancelEndShift} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Báo cáo Kết ca</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    {shiftReport ? (
                        <div>
                            <p><strong>Thu ngân:</strong> {shiftReport.cashierName}</p>
                            <p><strong>Ca làm việc:</strong> {shiftReport.shiftName}</p>
                            <p><strong>Vào ca:</strong> {new Date(shiftReport.clockInTime).toLocaleString('vi-VN')}</p>
                            {/* ClockOutTime sẽ là null vì đây là xem trước */}
                            <p><strong>Kết ca:</strong> {shiftReport.clockOutTime 
                                ? new Date(shiftReport.clockOutTime).toLocaleString('vi-VN') 
                                : 'Đang diễn ra'}
                            </p>
                            <hr />
                            <h5 className="text-center">Doanh thu trong ca</h5>
                            <Table striped bordered>
                                <tbody>
                                    <tr>
                                        <td>Tổng tiền mặt</td>
                                        <td className="text-end fw-bold">{shiftReport.totalCash.toLocaleString('vi-VN')} đ</td>
                                    </tr>
                                    <tr>
                                        <td>Tổng chuyển khoản (QR)</td>
                                        <td className="text-end fw-bold">{shiftReport.totalQr.toLocaleString('vi-VN')} đ</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Tổng cộng</strong></td>
                                        <td className="text-end fw-bold fs-5 text-danger">{shiftReport.totalAmount.toLocaleString('vi-VN')} đ</td>
                                    </tr>
                                    <tr>
                                        <td>Tổng số hóa đơn</td>
                                        <td className="text-end fw-bold">{shiftReport.totalOrders}</td>
                                    </tr>
                                </tbody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center"><Spinner animation="border" /></div>
                    )}
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    <Button variant="outline-secondary" onClick={handleCancelEndShift}>
                        Hủy
                    </Button>
                    <Button variant="secondary" onClick={handlePrintShiftReport} className="ms-auto">
                        <i className="bi bi-printer me-2"></i>In Báo cáo
                    </Button>
                    <Button 
                        variant="primary" 
                        onClick={handleConfirmEndShiftAndLogout} 
                        disabled={isConfirmingClockOut}
                        className="ms-2"
                    >
                        {isConfirmingClockOut ? 'Đang xử lý...' : 'Xác nhận & Đăng xuất'}
                    </Button>
                </BootstrapModal.Footer>
            </BootstrapModal>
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
                            <Form.Control type="text" name="companyAddress" onChange={handleVatInputChange} required />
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
            <BootstrapModal show={showCustomerSearchModal} onHide={handleCloseCustomerSearchModal} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Quản lý Khách hàng</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <InputGroup className="mb-3">
                        <Form.Control
                            placeholder="Nhập SĐT hoặc Tên Khách hàng..."
                            value={customerSearchTerm}
                            onChange={handleCustomerSearchChange}
                        />
                        <Button variant="primary" onClick={handleSearchCustomers}>Tìm</Button>
                    </InputGroup>
                    <ListGroup style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        {searchedCustomers.length > 0 ? (
                            searchedCustomers.map(cust => (
                                <ListGroup.Item key={cust.customerId} className="d-flex justify-content-between">
                                    <div>
                                        <div className="fw-bold">{cust.fullName}</div>
                                        <small className="text-muted">{cust.phoneNumber}</small>
                                    </div>
                                    {/* Nút Sửa có thể thêm ở đây sau */}
                                </ListGroup.Item>
                            ))
                        ) : (
                            <ListGroup.Item disabled>Không tìm thấy kết quả.</ListGroup.Item>
                        )}
                    </ListGroup>
                </BootstrapModal.Body>
                <BootstrapModal.Footer className="justify-content-between">
                    <Button variant="outline-secondary" onClick={handleCloseCustomerSearchModal}>
                        Đóng
                    </Button>
                    <Button variant="success" onClick={handleShowAddCustomerModal}>
                        <i className="bi bi-person-plus me-2"></i>
                        Thêm khách hàng mới
                    </Button>
                </BootstrapModal.Footer>
            </BootstrapModal>
            
            <BootstrapModal show={showCustomerAddModal} onHide={handleCloseAddCustomerModal} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Thêm Khách hàng mới</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    <Form onSubmit={handleSaveNewCustomer}>
                        <Form.Group className="mb-3">
                            <Form.Label>Tên đầy đủ</Form.Label>
                            <Form.Control type="text" name="fullName" onChange={handleCustomerFormChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Số điện thoại</Form.Label>
                            <Form.Control type="tel" name="phoneNumber" onChange={handleCustomerFormChange} required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Email (Không bắt buộc)</Form.Label>
                            <Form.Control type="email" name="email" onChange={handleCustomerFormChange} />
                        </Form.Group>

                        <div className="d-flex justify-content-end mt-4">
                            <Button variant="secondary" onClick={handleCloseAddCustomerModal} className="me-2">
                                Quay lại
                            </Button>
                            <Button variant="primary" type="submit" disabled={isSavingCustomer}>
                                {isSavingCustomer ? 'Đang lưu...' : 'Lưu'}
                            </Button>
                        </div>
                    </Form>
                </BootstrapModal.Body>
            </BootstrapModal>
            <BootstrapModal show={showQrModal} onHide={() => setShowQrModal(false)} centered>
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Thanh toán VietQR</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body className="text-center">
                    {isGeneratingQr ? (
                        <Spinner animation="border" />
                    ) : qrData ? (
                        <div>
                            <p>Quét mã QR để thanh toán số tiền:</p>
                            <h3 className="text-danger fw-bold">{qrData.amount.toLocaleString('vi-VN')}đ</h3>
                            <p className="text-muted" style={{fontSize: '0.9rem'}}>Nội dung: TT HD {qrData.orderId}</p>
                            
                            {/* Sửa thành QRCodeCanvas và thêm id */}
                            <QRCodeCanvas 
                                id="qr-canvas" // ID để "chụp ảnh"
                                value={qrData.qrString} 
                                size={256} 
                                includeMargin={true}
                            />
                        </div>
                    ) : (
                        <Alert variant="danger">Không thể tạo mã QR.</Alert>
                    )}
                </BootstrapModal.Body>
                <BootstrapModal.Footer>
                    {/* THÊM NÚT IN KÈM QR MỚI */}
                    <Button 
                        variant="outline-secondary" 
                        className="me-auto" // Đẩy về bên trái
                        onClick={handlePrintQrBill}
                        disabled={isProcessingPayment || isGeneratingQr || !qrData}
                    >
                        <i className="bi bi-printer me-2"></i>In Bill (kèm QR)
                    </Button>
                    
                    <Button variant="secondary" onClick={() => setShowQrModal(false)} disabled={isProcessingPayment}>
                        Hủy
                    </Button>
                    <Button 
                        variant="success" 
                        onClick={handleConfirmQrPayment} 
                        disabled={isProcessingPayment || isGeneratingQr || !qrData}
                    >
                        {isProcessingPayment ? 'Đang xử lý...' : 'Xác nhận đã nhận tiền'}
                    </Button>
                </BootstrapModal.Footer>
            </BootstrapModal>
            <BootstrapModal show={showHistoryModal} onHide={() => setShowHistoryModal(false)} centered size="lg">
                <BootstrapModal.Header closeButton>
                    <BootstrapModal.Title>Tra cứu Hóa đơn đã bán</BootstrapModal.Title>
                </BootstrapModal.Header>
                <BootstrapModal.Body>
                    {/* Bộ lọc ngày tháng */}
                    <Form as={Row} className="mb-3 p-3 bg-light rounded align-items-center">
                        <Col xs="auto">
                            <Form.Label className="mb-0">Từ ngày:</Form.Label>
                        </Col>
                        <Col xs="auto">
                            <DatePicker
                                selected={historyStartDate}
                                onChange={(date: Date | null) => { if (date) setHistoryStartDate(date); }}
                                dateFormat="dd/MM/yyyy"
                                className="form-control"
                            />
                        </Col>
                        <Col xs="auto">
                            <Form.Label className="mb-0">Đến ngày:</Form.Label>
                        </Col>
                        <Col xs="auto">
                            <DatePicker
                                selected={historyEndDate}
                                onChange={(date: Date | null) => { if (date) setHistoryEndDate(date); }}
                                minDate={historyStartDate} 
                                dateFormat="dd/MM/yyyy"
                                className="form-control"
                            />
                        </Col>
                        <Col xs="auto">
                            <Button onClick={handleFetchHistory} disabled={isLoadingHistory}>
                                {isLoadingHistory ? <Spinner as="span" size="sm" animation="border" /> : 'Tìm'}
                            </Button>
                        </Col>
                    </Form>
                    
                    {/* Bảng kết quả tra cứu */}
                    <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
                        <Table striped bordered hover responsive size="sm">
                            <thead>
                                <tr>
                                    <th>ID HĐ</th>
                                    <th>Bàn</th>
                                    <th>Tổng tiền</th>
                                    <th>Trạng thái</th>
                                    <th>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoadingHistory ? (
                                    <tr><td colSpan={5} className="text-center"><Spinner animation="border" size="sm" /></td></tr>
                                ) : historyOrders.length > 0 ? (
                                    historyOrders.map((order) => (
                                        <tr key={order.orderId}>
                                            <td>{order.orderId}</td>
                                            <td>{order.tableName}</td>
                                            <td className="text-end">{formatCurrency(order.totalAmount)}</td>
                                            <td>
                                                <Badge bg={order.status === 1 ? 'success' : 'danger'}>
                                                    {order.status === 1 ? 'Đã thanh toán' : 'Đã hủy'}
                                                </Badge>
                                            </td>
                                            <td>
                                                <Button 
                                                    variant="outline-info" 
                                                    size="sm" 
                                                    className="me-2"
                                                    onClick={() => handleReprintBill(order)}
                                                >
                                                    In lại
                                                </Button>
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
                                        <td colSpan={5} className="text-center text-muted">Không có dữ liệu.</td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </BootstrapModal.Body>
            </BootstrapModal>
        </Container>
    );
};

export default CashierPage;