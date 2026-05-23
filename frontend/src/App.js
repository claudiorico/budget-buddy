import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { VaultProvider, useVault } from "./contexts/VaultContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import Categories from "./pages/Categories";
import Goals from "./pages/Goals";
import VaultSetup from "./pages/VaultSetup";
import VaultUnlock from "./pages/VaultUnlock";
import VaultMigrate from "./pages/VaultMigrate";
import Profile from "./pages/Profile";
import Layout from "./components/Layout";
import "./App.css";

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-pulse text-muted-foreground">Carregando...</div>
  </div>
);

// Requires auth only (for vault setup/unlock/migrate pages)
const AuthRequiredRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

// Requires auth + unlocked vault
const VaultRoute = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const { vaultStatus } = useVault();

  if (authLoading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (vaultStatus === 'loading') return <LoadingScreen />;
  if (vaultStatus === 'not_setup') return <Navigate to="/vault/setup" replace />;
  if (vaultStatus === 'locked') return <Navigate to="/vault/unlock" replace />;
  return <Layout user={user}>{children}</Layout>;
};

// Public route — redirects to dashboard if authenticated and vault unlocked
const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const { vaultStatus } = useVault();

  if (loading) return <LoadingScreen />;
  if (user && vaultStatus === 'loading') return <LoadingScreen />;
  if (user && vaultStatus === 'unlocked') return <Navigate to="/dashboard" replace />;
  return children;
};

function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />

      {/* Vault management — auth required but vault does not need to be unlocked */}
      <Route path="/vault/setup" element={<AuthRequiredRoute><VaultSetup /></AuthRequiredRoute>} />
      <Route path="/vault/unlock" element={<AuthRequiredRoute><VaultUnlock /></AuthRequiredRoute>} />
      <Route path="/vault/migrate" element={<AuthRequiredRoute><VaultMigrate /></AuthRequiredRoute>} />

      {/* Protected app routes — require auth + unlocked vault */}
      <Route path="/dashboard" element={<VaultRoute><Dashboard /></VaultRoute>} />
      <Route path="/expenses" element={<VaultRoute><Expenses /></VaultRoute>} />
      <Route path="/categories" element={<VaultRoute><Categories /></VaultRoute>} />
      <Route path="/goals" element={<VaultRoute><Goals /></VaultRoute>} />
      <Route path="/profile" element={<VaultRoute><Profile /></VaultRoute>} />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <VaultProvider>
        <BrowserRouter>
          <AppRouter />
          <Toaster position="top-right" />
        </BrowserRouter>
      </VaultProvider>
    </AuthProvider>
  );
}

export default App;
