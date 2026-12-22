import { createBrowserRouter } from 'react-router';
import {
  AdminBookingsPage,
  AdminDashboardPage,
  AdminRideDetailPage,
  AdminUsersPage,
} from '@/features/admin';
import { LoginPage } from '@/features/auth/LoginPage';
import {
  CreateRidePage,
  CustomerBookingsPage,
  CustomerDashboardPage,
  CustomerRideDetailPage,
} from '@/features/customer';
import {
  DriverAssignedPage,
  DriverAvailablePage,
  DriverDashboardPage,
  DriverRideDetailPage,
} from '@/features/driver';
import { AdminLayout } from '@/layouts/AdminLayout';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { DriverLayout } from '@/layouts/DriverLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ComponentsShowcasePage } from '@/pages/ComponentsShowcasePage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { ProtectedRoute } from './ProtectedRoute';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'ui-kit', element: <ComponentsShowcasePage /> },
    ],
  },
  {
    path: 'login',
    element: <LoginPage />,
  },
  {
    path: 'unauthorized',
    element: <UnauthorizedPage />,
  },
  {
    path: 'customer',
    element: (
      <ProtectedRoute allowedRoles={['CUSTOMER']}>
        <CustomerLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <CustomerDashboardPage /> },
      { path: 'book', element: <CreateRidePage /> },
      { path: 'bookings', element: <CustomerBookingsPage /> },
      { path: 'bookings/:id', element: <CustomerRideDetailPage /> },
    ],
  },
  {
    path: 'driver',
    element: (
      <ProtectedRoute allowedRoles={['DRIVER']}>
        <DriverLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <DriverDashboardPage /> },
      { path: 'available', element: <DriverAvailablePage /> },
      { path: 'assigned', element: <DriverAssignedPage /> },
      { path: 'rides/:id', element: <DriverRideDetailPage /> },
    ],
  },
  {
    path: 'admin',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'bookings', element: <AdminBookingsPage /> },
      { path: 'bookings/:id', element: <AdminRideDetailPage /> },
      { path: 'users', element: <AdminUsersPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
