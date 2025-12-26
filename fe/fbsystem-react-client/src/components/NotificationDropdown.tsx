import { useEffect, useState } from 'react';
import { Dropdown, Badge, ListGroup } from 'react-bootstrap';
import axiosInstance from '../api/axiosInstance';
import { useAuthStore } from '../stores/authStore';
import * as signalR from '@microsoft/signalr';
import type { SystemNotificationDto } from '../types';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

const NotificationDropdown = () => {
    const [notifications, setNotifications] = useState<SystemNotificationDto[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const { token } = useAuthStore();
    const navigate = useNavigate();

    const fetchNotifications = async () => {
        try {
            const res = await axiosInstance.get<SystemNotificationDto[]>('/api/notifications');
            setNotifications(res.data);
            setUnreadCount(res.data.filter(n => !n.isRead).length);
        } catch (err) {
            console.error("Lỗi tải thông báo:", err);
        }
    };

    useEffect(() => {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, { accessTokenFactory: () => token })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.None)
            .build();

        connection.on("ReceiveNotification", (message: string) => {
            toast.info(`${message}`, { autoClose: 5000 }); 
            fetchNotifications(); 
        });

        connection.on("RefreshNotifications", () => {
            fetchNotifications();
        });

        const start = async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    await connection.invoke("JoinGroup", "Admin"); 
                }
            } catch (e) { console.error(e); }
        };
        
        setTimeout(() => start(), 100);
        fetchNotifications(); 

        return () => {
            connection.stop().catch(() => {});
        };
    }, [token]);

    const handleRead = async (id: number, isRead: boolean) => {
        if (isRead) return; 
        try {
            await axiosInstance.put(`/api/notifications/${id}/read`);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Lỗi cập nhật trạng thái đọc", error);
        }
    };

    const handleNotificationClick = (notif: SystemNotificationDto) => {
        handleRead(notif.id, notif.isRead);
        
        // Điều hướng tùy nội dung (Ví dụ: yêu cầu sửa thông tin -> đến trang quản lý nhân viên)
        // if (notif.message.includes("yêu cầu sửa")) {
        //     navigate('/admin/users');
        // }
    };

    return (
        <Dropdown align="end">
            <Dropdown.Toggle variant="light" id="dropdown-notification" className="position-relative border-0 bg-transparent">
                <i className="bi bi-bell fs-4 text-secondary"></i>
                {unreadCount > 0 && (
                    <Badge 
                        pill 
                        bg="danger" 
                        className="position-absolute top-0 start-100 translate-middle border border-light rounded-circle p-1"
                        style={{ fontSize: '0.65rem', minWidth: '18px' }}
                    >
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </Badge>
                )}
            </Dropdown.Toggle>

            <Dropdown.Menu style={{ width: '350px', maxHeight: '500px', overflowY: 'auto' }} className="shadow border-0">
                <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
                    <h6 className="mb-0 fw-bold">Thông báo</h6>
                </div>
                
                {notifications.length === 0 ? (
                    <div className="text-center py-4 text-muted">
                        <i className="bi bi-bell-slash fs-3 d-block mb-2"></i>
                        Không có thông báo nào
                    </div>
                ) : (
                    <ListGroup variant="flush">
                        {notifications.map((notif) => (
                            <ListGroup.Item 
                                key={notif.id} 
                                action 
                                onClick={() => handleNotificationClick(notif)}
                                className={`border-bottom px-3 py-2 ${notif.isRead ? 'bg-white' : 'bg-light'}`}
                            >
                                <div className="d-flex w-100 justify-content-between align-items-start">
                                    <div>
                                        <small className={`d-block mb-1 ${!notif.isRead ? 'fw-bold text-primary' : 'text-dark'}`}>
                                            {!notif.isRead && <i className="bi bi-circle-fill me-1" style={{fontSize: '8px'}}></i>}
                                            Hệ thống
                                        </small>
                                        <p className="mb-1 small text-break" style={{lineHeight: '1.4'}}>{notif.message}</p>
                                    </div>
                                    <small className="text-muted ms-2" style={{fontSize: '0.7rem', whiteSpace: 'nowrap'}}>
                                        {new Date(notif.createdAt).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'})}<br/>
                                        {new Date(notif.createdAt).toLocaleDateString('vi-VN', {day:'2-digit', month:'2-digit'})}
                                    </small>
                                </div>
                            </ListGroup.Item>
                        ))}
                    </ListGroup>
                )}
                {notifications.length > 0 && (
                    <div className="text-center py-2 border-top bg-light">
                        <small className="text-muted">Hiển thị 20 thông báo mới nhất</small>
                    </div>
                )}
            </Dropdown.Menu>
        </Dropdown>
    );
};

export default NotificationDropdown;