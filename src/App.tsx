import React from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { PublicLayout } from './components/PublicLayout';
import { AdminLayout } from './components/AdminLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

import { HomePage } from './pages/HomePage';
import { PhotographyPage } from './pages/PhotographyPage';
import { VideosPage } from './pages/VideosPage';
import { ReelsPage } from './pages/ReelsPage';
import { AboutPage } from './pages/AboutPage';
import { ServicesPage } from './pages/ServicesPage';
import { ContactPage } from './pages/ContactPage';
import { BookPage } from './pages/BookPage';

import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminResetPasswordPage } from './pages/admin/AdminResetPasswordPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminReelsPage } from './pages/admin/AdminReelsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminServicesPage } from './pages/admin/AdminServicesPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminQuotationsPage } from './pages/admin/AdminQuotationsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminBrandingPage } from './pages/admin/AdminBrandingPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export const App: React.FC = () => {
  return (
    <Routes>
      {/* Public Website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/photography" element={<PhotographyPage />} />
        <Route path="/videos" element={<VideosPage />} />
        <Route path="/reels" element={<ReelsPage />} />
        <Route path="/profile" element={<AboutPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/book" element={<BookPage />} />
      </Route>

      {/* Admin Auth */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/reset-password" element={<AdminResetPasswordPage />} />

      {/* Private Admin Dashboard */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="profile" element={<AdminProfilePage />} />
        <Route path="photos" element={<AdminMediaPage mediaType="photo" />} />
        <Route path="videos" element={<AdminMediaPage mediaType="video" />} />
        <Route path="reels" element={<AdminReelsPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="services" element={<AdminServicesPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="quotations" element={<AdminQuotationsPage />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route path="branding" element={<AdminBrandingPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
export default App;
