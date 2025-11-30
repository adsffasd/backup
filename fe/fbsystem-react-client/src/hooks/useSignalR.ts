import { useEffect, useState, useRef } from 'react';
import * as signalR from '@microsoft/signalr';
import type { KdsItemDto } from '../types';
import { OrderItemStatus } from '../types';
import { useAuthStore } from '../stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';

export const useSignalR = (groupName: string) => {
    const [items, setItems] = useState<KdsItemDto[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const { token } = useAuthStore.getState();
    
    const connectionRef = useRef<signalR.HubConnection | null>(null);

    useEffect(() => {
        if (!groupName || !token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/notificationHub`, {
                accessTokenFactory: () => token
            })
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.Warning) 
            .build();

        connectionRef.current = connection;

        connection.on("ReceiveNewOrderItems", (newItems: KdsItemDto[]) => {
            console.log("SignalR: Nhận món mới:", newItems);
            setItems(prevItems => {
                const existingIds = new Set(prevItems.map(i => i.orderItemId));
                const uniqueNewItems = newItems.filter(i => !existingIds.has(i.orderItemId));
                return [...prevItems, ...uniqueNewItems];
            });
        });

        connection.on("UpdateItemStatus", (orderItemId: number, newStatus: number) => {
            console.log(`SignalR: Món #${orderItemId} đổi trạng thái -> ${newStatus}`);
            setItems(prevItems => {
                if (newStatus === OrderItemStatus.Completed) {
                    return prevItems.filter(item => item.orderItemId !== orderItemId);
                }
                return prevItems.map(item => 
                    item.orderItemId === orderItemId 
                        ? { ...item, status: newStatus as OrderItemStatus } // <-- ÉP KIỂU Ở ĐÂY
                        : item
                );
            });
        });
        const startTimeout = setTimeout(async () => {
            try {
                if (connection.state === signalR.HubConnectionState.Disconnected) {
                    await connection.start();
                    console.log(`SignalR: Đã kết nối (${groupName}).`);
                    setIsConnected(true);
                    await connection.invoke("JoinGroup", groupName);
                }
            } catch (err: any) {
                console.error("SignalR Connection Error:", err);
            }
        }, 50); 

        return () => {
            clearTimeout(startTimeout);

            connection.off("ReceiveNewOrderItems");
            connection.off("UpdateItemStatus");
            
            if (connection.state !== signalR.HubConnectionState.Disconnected) {
                connection.stop().catch(() => {}); 
            }
            setIsConnected(false);
            connectionRef.current = null;
        };
    }, [groupName, token]);

    return { items, setItems, isConnected };
};