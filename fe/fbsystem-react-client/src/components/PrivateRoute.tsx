import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import type { ReactNode } from 'react';

interface PrivateRouteProps {
    children: ReactNode;
    roles?: string[]; 
}

const PrivateRoute = ({ children, roles }: PrivateRouteProps) => {
    const { token, userInfo } = useAuthStore();

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (roles && roles.length > 0 && userInfo) {
        const hasPermission = roles.some(role => userInfo.roles.includes(role));
        
        if (!hasPermission) {
            return <Navigate to="/login" replace />;
        }
    }
    return <>{children}</>;
};

export default PrivateRoute;