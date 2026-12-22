import {
  CalendarPlus,
  ClipboardList,
  Compass,
  LayoutDashboard,
  Layers,
  ListChecks,
  Navigation,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const publicNavSections: NavSection[] = [
  {
    title: 'FleetFlow',
    items: [
      { label: 'Overview', to: '/', icon: Compass, end: true },
      { label: 'UI Components', to: '/ui-kit', icon: Layers, end: true },
    ],
  },
];

export const customerNavSections: NavSection[] = [
  {
    title: 'Customer Portal',
    items: [
      { label: 'Dashboard', to: '/customer', icon: LayoutDashboard, end: true },
      { label: 'Create Ride', to: '/customer/book', icon: CalendarPlus, end: true },
      { label: 'My Rides', to: '/customer/bookings', icon: ClipboardList, end: true },
    ],
  },
];

export const driverNavSections: NavSection[] = [
  {
    title: 'Driver Console',
    items: [
      { label: 'Dashboard', to: '/driver', icon: LayoutDashboard, end: true },
      { label: 'Available Rides', to: '/driver/available', icon: ListChecks, end: true },
      { label: 'Assigned Rides', to: '/driver/assigned', icon: Navigation, end: true },
    ],
  },
];

export const adminNavSections: NavSection[] = [
  {
    title: 'Admin Control',
    items: [
      { label: 'Dashboard & Metrics', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'All Rides', to: '/admin/bookings', icon: ClipboardList, end: true },
      { label: 'Drivers & Customers', to: '/admin/users', icon: Users, end: true },
    ],
  },
];
