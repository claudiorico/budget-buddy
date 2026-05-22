import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useVault } from '../contexts/VaultContext';
import { validateMnemonic } from '../lib/crypto';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { Lock, KeyRound } from 'lucide-react';

export default function VaultUnlock() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { unlockVault, recoverVault } = useVault();

  const [mode, setMode] = useState('unlock'); // 'unlock' | 'recover'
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
    const mnemonicError = validateMnemonic(normalizedMnemonic);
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            {mode === 'unlock' ? (
              <Lock className="h-12 w-12 text-primary" />
            ) : (
              <KeyRound className="h-12 w-12 text-primary" />
            )}
          </div>
          <h1 className="text-2xl font-bold">
            {mode === 'unlock' ? 'Desbloquear Cofre' : 'Recuperar Cofre'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {mode === 'unlock'
              ? 'Digite sua senha do cofre para acessar seus dados.'
              : 'Use suas 12 palavras de recuperação para redefinir sua senha.'}
          </p>
        </div>

        {mode === 'unlock' && (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className={`space-y-2 transition-transform ${shake ? 'animate-shake' : ''}`}>
              <Label htmlFor="vault-password">Senha do cofre</Label>
              <Input
                id="vault-password"
                type="password"
                placeholder="Sua senha do cofre"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoFocus
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Desbloqueando...' : 'Desbloquear'}
            </Button>
            <div className="text-center">
              <button
                type="button"
                onClick={() => { setMode('recover'); setError(''); setPassword(''); }}
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Esqueceu a senha? Use a chave de recuperação
              </button>
            </div>
            <div className="text-center">
              <button
                type="button"
                onClick={logout}
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Sair da conta
              </button>
            </div>
          </form>
        )}

        {mode === 'recover' && (
          <form onSubmit={handleRecover} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="mnemonic">12 palavras de recuperação</Label>
              <Textarea
                id="mnemonic"
                placeholder="palavra1 palavra2 palavra3 ..."
                value={mnemonic}
                onChange={e => setMnemonic(e.target.value)}
                rows={3}
                className="font-mono text-sm"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">Digite as 12 palavras separadas por espaço</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha do cofre</Label>
              <Input
                id="new-password"
                type="password"
                placeholder="Mínimo 8 caracteres"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new">Confirmar nova senha</Label>
              <Input
                id="confirm-new"
                type="password"
                placeholder="Repita a nova senha"
                value={confirmNewPassword}
                onChange={e => setConfirmNewPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Recuperando...' : 'Recuperar cofre'}
            </Button>
            <div className="text-center">
              <button
                type="button"
                onClick={() => { setMode('unlock'); setError(''); }}
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Voltar para login com senha
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
