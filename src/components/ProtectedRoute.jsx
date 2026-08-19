import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loading from './Loading';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading fullScreen text="Verifying session credentials..." />;
  }

  const token = localStorage.getItem('smart_waste_token');

  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = String(user.role || '').trim().toLowerCase();
    const normalizedAllowed = allowedRoles
      .flat()
      .map(r => String(r).trim().toLowerCase());

    // Map worker synonyms (driver / sanitation_worker)
    const isPermitted = normalizedAllowed.includes(userRole) ||
      (userRole === 'sanitation_worker' && normalizedAllowed.includes('driver')) ||
      (userRole === 'driver' && normalizedAllowed.includes('sanitation_worker'));

    if (!isPermitted) {
      console.warn(`[ROUTER 403] User with role '${userRole}' denied on route '${location.pathname}'. Allowed: [${normalizedAllowed.join(', ')}]`);
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
