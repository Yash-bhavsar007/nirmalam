import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import PublicLayout from '../layouts/PublicLayout';
import CitizenLayout from '../layouts/CitizenLayout';
import AdminLayout from '../layouts/AdminLayout';
import WorkerLayout from '../layouts/WorkerLayout';

// Protected Route Guard
import ProtectedRoute from '../components/ProtectedRoute';

// Public Pages
import Home from '../pages/Home';
import Login from '../pages/Login';
import Register from '../pages/Register';
import NotFound from '../pages/NotFound';
import Unauthorized from '../pages/Unauthorized';

// Citizen Pages
import CitizenDashboard from '../pages/citizen/CitizenDashboard';
import MyComplaints from '../pages/citizen/MyComplaints';
import TrackComplaint from '../pages/citizen/TrackComplaint';
import Profile from '../pages/citizen/Profile';
import ChangePassword from '../pages/citizen/ChangePassword';
import CitizenNotifications from '../pages/citizen/CitizenNotifications';
import GreenBadges from '../pages/citizen/GreenBadges';

// Admin Pages
import AdminDashboard from '../pages/admin/AdminDashboard';
import Complaints from '../pages/admin/Complaints';
import AssignWorker from '../pages/admin/AssignWorker';
import SanitationWorkers from '../pages/admin/SanitationWorkers';
import Citizens from '../pages/admin/Citizens';
import ComplaintsMap from '../pages/admin/ComplaintsMap';
import AdminHotspots from '../pages/admin/AdminHotspots';
import AdminNotifications from '../pages/admin/AdminNotifications';
import AdminProfile from '../pages/admin/AdminProfile';

// Sanitation Worker Pages
import WorkerDashboard from '../pages/worker/WorkerDashboard';
import MyTasks from '../pages/worker/MyTasks';
import WorkerHotspots from '../pages/worker/WorkerHotspots';
import WorkerNotifications from '../pages/worker/WorkerNotifications';
import WorkerProfile from '../pages/worker/WorkerProfile';

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="/404" element={<NotFound />} />
      </Route>

      {/* Citizen Portal (Protected) */}
      <Route
        path="/citizen"
        element={
          <ProtectedRoute allowedRoles={['citizen']}>
            <CitizenLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<CitizenDashboard />} />
        <Route path="report-waste" element={<Navigate to="/citizen/dashboard" replace />} />
        <Route path="my-complaints" element={<MyComplaints />} />
        <Route path="track-complaint" element={<TrackComplaint />} />
        <Route path="track-complaint/:id" element={<TrackComplaint />} />
        <Route path="profile" element={<Profile />} />
        <Route path="green-badges" element={<GreenBadges />} />
        <Route path="green-credits" element={<Navigate to="/citizen/green-badges" replace />} />
        <Route path="change-password" element={<ChangePassword />} />
        <Route path="notifications" element={<CitizenNotifications />} />
        <Route index element={<Navigate to="/citizen/dashboard" replace />} />
      </Route>

      {/* Admin Portal (Protected) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="complaints" element={<Complaints />} />
        <Route path="assign-worker" element={<AssignWorker />} />
        <Route path="assign-driver" element={<AssignWorker />} />
        <Route path="workers" element={<SanitationWorkers />} />
        <Route path="drivers" element={<SanitationWorkers />} />
        <Route path="hotspots" element={<AdminHotspots />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="vehicles" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="citizens" element={<Citizens />} />
        <Route path="reports" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="map" element={<ComplaintsMap />} />
        <Route path="profile" element={<AdminProfile />} />
        <Route path="change-password" element={<ChangePassword />} />
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
      </Route>

      {/* Sanitation Worker Portal (Protected) */}
      <Route
        path="/worker"
        element={
          <ProtectedRoute allowedRoles={['sanitation_worker', 'driver']}>
            <WorkerLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<WorkerDashboard />} />
        <Route path="tasks" element={<MyTasks />} />
        <Route path="hotspots" element={<WorkerHotspots />} />
        <Route path="assigned-complaints" element={<Navigate to="/worker/tasks" replace />} />
        <Route path="update-status" element={<Navigate to="/worker/tasks" replace />} />
        <Route path="notifications" element={<WorkerNotifications />} />
        <Route path="profile" element={<WorkerProfile />} />
        <Route path="change-password" element={<ChangePassword />} />
        <Route index element={<Navigate to="/worker/dashboard" replace />} />
      </Route>

      {/* Legacy /driver route redirects */}
      <Route path="/driver/*" element={<Navigate to="/worker/dashboard" replace />} />

      {/* Catch-all 404 Route */}
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
};

export default AppRoutes;
