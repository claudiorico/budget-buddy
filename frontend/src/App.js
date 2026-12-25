import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { VaultProvider, useVault } from "./contexts/VaultContext";
import { DataProvider } from "./contexts/DataContext";
import Login from "./pages/Login";
import Landing from "./pages/Landing";
import Privacy from "./pages/Privacy";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import Income from "./pages/Income";
import Categories from "./pages/Categories";
import Goals from "./pages/Goals";
import VaultSetup from "./pages/VaultSetup";
import VaultUnlock from "./pages/VaultUnlock";
import Profile from "./pages/Profile";
import Layout from "./components/Layout";
import "./App.css";

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-pulse text-muted-foreground">Carregando...</div>
  </div>
);

const AuthRequiredRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const VaultRoute = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const { vaultStatus } = useVault();

  if (authLoading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (vaultStatus === 'loading') return <LoadingScreen />;
  if (vaultStatus === 'setup_needed') return <Navigate to="/vault/setup" replace />;
  if (vaultStatus === 'locked') return <Navigate to="/vault/unlock" replace />;
  return <Layout user={user}>{children}</Layout>;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const { vaultStatus } = useVault();

  if (loading) return <LoadingScreen />;
  if (user && vaultStatus === 'loading') return <LoadingScreen />;
  if (user && vaultStatus === 'unlocked') return <Navigate to="/dashboard" replace />;
  if (user && vaultStatus === 'setup_needed') return <Navigate to="/vault/setup" replace />;
  if (user && vaultStatus === 'locked') return <Navigate to="/vault/unlock" replace />;
  return children;
};

function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      {/* Vault routes */}
      <Route path="/vault/setup" element={<AuthRequiredRoute><VaultSetup /></AuthRequiredRoute>} />
      <Route path="/vault/unlock" element={<AuthRequiredRoute><VaultUnlock /></AuthRequiredRoute>} />
      {/* Protected app routes */}
      <Route path="/dashboard" element={<VaultRoute><Dashboard /></VaultRoute>} />
      <Route path="/expenses" element={<VaultRoute><Expenses /></VaultRoute>} />
      <Route path="/income" element={<VaultRoute><Income /></VaultRoute>} />
      <Route path="/categories" element={<VaultRoute><Categories /></VaultRoute>} />
      <Route path="/goals" element={<VaultRoute><Goals /></VaultRoute>} />
      <Route path="/profile" element={<VaultRoute><Profile /></VaultRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <VaultProvider>
        <DataProvider>
          <BrowserRouter>
            <AppRouter />
            <Toaster position="top-right" />
          </BrowserRouter>
        </DataProvider>
      </VaultProvider>
    </AuthProvider>
  );
}

export default App;
