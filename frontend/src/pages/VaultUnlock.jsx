import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useVault } from '../contexts/VaultContext';
import { validateMnemonic } from '../lib/crypto';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { Lock, KeyRound, LogOut } from 'lucide-react';

const BRAND_BG = "linear-gradient(160deg, #3B0764 0%, #1e0438 60%, #0f0220 100%)";

export default function VaultUnlock() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { unlockVault, recoverVault } = useVault();

  const [mode, setMode] = useState('unlock');
  const [password, setPassword] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const success = await unlockVault(password);
      if (success) {
        navigate('/dashboard');
      } else {
        setError('Senha incorreta');
        triggerShake();
      }
    } catch {
      setError('Erro ao desbloquear. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e) => {
    e.preventDefault();
    setError('');
    const normalizedMnemonic = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
    const mnemonicError = await validateMnemonic(normalizedMnemonic);
    if (mnemonicError) { setError(mnemonicError); return; }
    if (newPassword.length < 8) { setError('A nova senha deve ter ao menos 8 caracteres'); return; }
    if (newPassword !== confirmNewPassword) { setError('As senhas não coincidem'); return; }
    setLoading(true);
    try {
      const success = await recoverVault(normalizedMnemonic, newPassword);
      if (success) {
        toast.success('Cofre recuperado com sucesso!');
        navigate('/dashboard');
      } else {
        setError('Palavras de recuperação inválidas');
        triggerShake();
      }
    } catch {
      setError('Erro ao recuperar o cofre. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "bg-white/10 border-white/20 text-white placeholder:text-white/30 focus-visible:ring-orange-400";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden"
      style={{ background: BRAND_BG }}>

      {/* Glow orbs */}
      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.12) 0%, transparent 70%)" }} />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)" }} />

      <div className="relative z-10 w-full max-w-sm space-y-6">
        {/* Brand header */}
        <div className="flex flex-col items-center gap-3 pb-2">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl scale-110"
              style={{ filter: "blur(16px)", background: "rgba(249,115,22,0.25)" }} />
            <div className="relative w-16 h-16 rounded-2xl overflow-hidden shadow-xl"
              style={{ border: "1px solid rgba(249,115,22,0.3)" }}>
              <img src="/brand-icon.png" alt="Logo" className="w-full h-full object-cover" />
            </div>
          </div>
          <div className="text-center">
            <h1 className="text-xl font-bold text-white flex items-center gap-2 justify-center">
              {mode === 'unlock'
                ? <><Lock className="h-5 w-5" style={{ color: "#fb923c" }} /> Desbloquear Cofre</>
                : <><KeyRound className="h-5 w-5" style={{ color: "#fb923c" }} /> Recuperar Cofre</>
              }
            </h1>
            <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>
              {mode === 'unlock'
                ? 'Digite sua senha do cofre para acessar seus dados'
                : 'Use suas 12 palavras para redefinir a senha'}
            </p>
          </div>
        </div>

        {/* Form card */}
        <div className={`rounded-2xl p-6 space-y-4 transition-transform ${shake ? 'animate-shake' : ''}`}
          style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" }}>

          {mode === 'unlock' && (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Senha do cofre</Label>
                <Input
                  type="password"
                  placeholder="Sua senha do cofre"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoFocus
                  className={inputCls}
                />
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <button type="submit" disabled={loading}
                className="w-full h-11 rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-60"
                style={{ background: "#fff", color: "#1e0438" }}>
                {loading ? 'Desbloqueando…' : 'Desbloquear'}
              </button>
              <div className="space-y-2 pt-1">
                <button type="button" onClick={() => { setMode('recover'); setError(''); setPassword(''); }}
                  className="w-full text-sm text-center transition-colors"
                  style={{ color: "rgba(255,255,255,0.35)" }}
                  onMouseEnter={e => (e.target.style.color = "rgba(255,255,255,0.65)")}
                  onMouseLeave={e => (e.target.style.color = "rgba(255,255,255,0.35)")}>
                  Esqueceu a senha? Usar chave de recuperação
                </button>
                <button type="button" onClick={logout}
                  className="w-full flex items-center justify-center gap-1.5 text-sm transition-colors"
                  style={{ color: "rgba(255,255,255,0.25)" }}
                  onMouseEnter={e => (e.target.style.color = "rgba(255,100,100,0.7)")}
                  onMouseLeave={e => (e.target.style.color = "rgba(255,255,255,0.25)")}>
                  <LogOut className="h-3.5 w-3.5" /> Sair da conta
                </button>
              </div>
            </form>
          )}

          {mode === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">12 palavras de recuperação</Label>
                <Textarea
                  placeholder="palavra1 palavra2 palavra3 ..."
                  value={mnemonic}
                  onChange={e => setMnemonic(e.target.value)}
                  rows={3}
                  className={`font-mono text-sm ${inputCls}`}
                  autoFocus
                />
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                  Digite as 12 palavras separadas por espaço
                </p>
              </div>
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Nova senha do cofre</Label>
                <Input type="password" placeholder="Mínimo 8 caracteres"
                  value={newPassword} onChange={e => setNewPassword(e.target.value)}
                  className={inputCls} />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Confirmar nova senha</Label>
                <Input type="password" placeholder="Repita a nova senha"
                  value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)}
                  className={inputCls} />
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <button type="submit" disabled={loading}
                className="w-full h-11 rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-60"
                style={{ background: "#fff", color: "#1e0438" }}>
                {loading ? 'Recuperando…' : 'Recuperar cofre'}
              </button>
              <button type="button" onClick={() => { setMode('unlock'); setError(''); }}
                className="w-full text-sm text-center transition-colors"
                style={{ color: "rgba(255,255,255,0.35)" }}
                onMouseEnter={e => (e.target.style.color = "rgba(255,255,255,0.65)")}
                onMouseLeave={e => (e.target.style.color = "rgba(255,255,255,0.35)")}>
                ← Voltar para login com senha
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
