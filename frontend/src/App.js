import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminRoute } from "./components/AdminRoute";

// Pages
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import VerifyPhonePage from "./pages/VerifyPhonePage";
import BuyTicketsPage from "./pages/BuyTicketsPage";
import MyTicketsPage from "./pages/MyTicketsPage";
import RankingPage from "./pages/RankingPage";
import HistoryPage from "./pages/HistoryPage";
import ProfilePage from "./pages/ProfilePage";
import ClaimPrizePage from "./pages/ClaimPrizePage";
import ReferralsPage from "./pages/ReferralsPage";
import TermsPage from "./pages/TermsPage";
import PrivacyPage from "./pages/PrivacyPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminRaffles from "./pages/admin/AdminRaffles";
import AdminClaims from "./pages/admin/AdminClaims";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminReferrals from "./pages/admin/AdminReferrals";

// Components
import { BottomNav } from "./components/BottomNav";
import { Header } from "./components/Header";

import "@/App.css";

function AppLayout({ children, showNav = true, showHeader = true }) {
  return (
    <div className="min-h-screen bg-background">
      {showHeader && <Header />}
      <main className="pb-20">
        {children}
      </main>
      {showNav && <BottomNav />}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          
          {/* Protected Routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <AppLayout>
                <HomePage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/verify-phone" element={
            <ProtectedRoute>
              <AppLayout showNav={false}>
                <VerifyPhonePage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/buy/:raffleId" element={
            <ProtectedRoute>
              <AppLayout>
                <BuyTicketsPage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/my-tickets" element={
            <ProtectedRoute>
              <AppLayout>
                <MyTicketsPage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/ranking" element={
            <ProtectedRoute>
              <AppLayout>
                <RankingPage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/history" element={
            <ProtectedRoute>
              <AppLayout>
                <HistoryPage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/profile" element={
            <ProtectedRoute>
              <AppLayout>
                <ProfilePage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/referrals" element={
            <ProtectedRoute>
              <AppLayout>
                <ReferralsPage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/claim/:raffleId" element={
            <ProtectedRoute>
              <AppLayout showNav={false}>
                <ClaimPrizePage />
              </AppLayout>
            </ProtectedRoute>
          } />
          
          {/* Admin Routes */}
          <Route path="/admin" element={
            <AdminRoute>
              <AppLayout showNav={false}>
                <AdminDashboard />
              </AppLayout>
            </AdminRoute>
          } />
          
          <Route path="/admin/raffles" element={
            <AdminRoute>
              <AppLayout showNav={false}>
                <AdminRaffles />
              </AppLayout>
            </AdminRoute>
          } />
          
          <Route path="/admin/claims" element={
            <AdminRoute>
              <AppLayout showNav={false}>
                <AdminClaims />
              </AppLayout>
            </AdminRoute>
          } />
          
          <Route path="/admin/payments" element={
            <AdminRoute>
              <AppLayout showNav={false}>
                <AdminPayments />
              </AppLayout>
            </AdminRoute>
          } />
          
          <Route path="/admin/referrals" element={
            <AdminRoute>
              <AppLayout showNav={false}>
                <AdminReferrals />
              </AppLayout>
            </AdminRoute>
          } />
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        
        <Toaster 
          position="top-center"
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#fff',
              borderRadius: '12px',
            },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
