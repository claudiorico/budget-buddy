import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useVault } from '../contexts/VaultContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { toast } from 'sonner';
import { ShieldCheck, Copy, Check, KeyRound, AlertTriangle, Heart, Coffee } from 'lucide-react';

// Troque pelo seu username do Ko-fi quando criar a conta
const KOFI_URL = 'https://ko-fi.com/budgetbuddyapp';

const REGEN_STEPS = { IDLE: 'idle', CONFIRM_PASSWORD: 'confirm_password', SHOW_MNEMONIC: 'show_mnemonic' };

export default function Profile() {
  const { user } = useAuth();
  const { regenerateRecoveryKey } = useVault();

  const [regenStep, setRegenStep] = useState(REGEN_STEPS.IDLE);
  const [password, setPassword] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegenStart = () => {
    setPassword('');
    setError('');
    setRegenStep(REGEN_STEPS.CONFIRM_PASSWORD);
  };

  const handleRegenConfirm = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const newMnemonic = await regenerateRecoveryKey(password);
      if (!newMnemonic) {
        setError('Senha incorreta. Tente novamente.');
        setLoading(false);
        return;
      }
      setMnemonic(newMnemonic);
      setPassword('');
      setRegenStep(REGEN_STEPS.SHOW_MNEMONIC);
    } catch {
      setError('Erro ao renovar a chave. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenDone = () => {
    setMnemonic('');
    setCopied(false);
    setRegenStep(REGEN_STEPS.IDLE);
    toast.success('Chave de recuperação renovada com sucesso!');
  };

  const words = mnemonic ? mnemonic.split(' ') : [];

  return (
    <div className="space-y-6 animate-fade-in max-w-xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
        <p className="text-muted-foreground">Informações da conta e segurança</p>
      </div>

      {/* Account info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conta Google</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14">
              <AvatarImage src={user?.picture} />
              <AvatarFallback>{user?.name?.charAt(0) || 'U'}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold">{user?.name}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Support / donation */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary/10 rounded-xl shrink-0">
              <Coffee className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="font-semibold flex items-center gap-1">
                  Apoiar o projeto
                  <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  O Budget Buddy é gratuito e sem anúncios. Se ele te ajuda a controlar seus gastos, considere apoiar o desenvolvimento.
                </p>
              </div>
              <Button
                variant="outline"
                className="gap-2 border-primary/30 hover:bg-primary/10"
                onClick={() => window.open(KOFI_URL, '_blank', 'noopener,noreferrer')}
              >
                <Coffee className="h-4 w-4" />
                Apoiar no Ko-fi
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vault security */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Segurança do Cofre
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {regenStep === REGEN_STEPS.IDLE && (
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-muted-foreground" />
                  Chave de recuperação (12 palavras)
                </p>
                <p className="text-xs text-muted-foreground">
                  Gera um novo conjunto de 12 palavras e invalida as anteriores. Use se suspeitar que a chave antiga foi comprometida.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleRegenStart} className="shrink-0">
                Renovar
              </Button>
            </div>
          )}

          {regenStep === REGEN_STEPS.CONFIRM_PASSWORD && (
            <form onSubmit={handleRegenConfirm} className="space-y-4">
              <div className="rounded-lg border bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 p-3">
                <p className="text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  As 12 palavras anteriores deixarão de funcionar. Anote as novas antes de fechar a tela.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vault-password">Confirme a senha do cofre</Label>
                <Input
                  id="vault-password"
                  type="password"
                  placeholder="Senha do cofre"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoFocus
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setRegenStep(REGEN_STEPS.IDLE); setError(''); }}>
                  Cancelar
                </Button>
                <Button type="submit" className="flex-1" disabled={!password || loading}>
                  {loading ? 'Gerando...' : 'Confirmar'}
                </Button>
              </div>
            </form>
          )}

          {regenStep === REGEN_STEPS.SHOW_MNEMONIC && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 p-4 space-y-3">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                  Nova chave de recuperação — guarde em local seguro
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  As 12 palavras anteriores foram invalidadas. Esta tela não será exibida novamente.
                </p>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {words.map((word, i) => (
                    <div key={i} className="flex items-center gap-1 rounded bg-white dark:bg-amber-900 px-2 py-1 text-sm border border-amber-200 dark:border-amber-700">
                      <span className="text-xs text-amber-500 w-4 shrink-0">{i + 1}.</span>
                      <span className="font-mono font-medium">{word}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Button variant="outline" className="w-full gap-2" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copiado!' : 'Copiar palavras'}
              </Button>
              <Button className="w-full" onClick={handleRegenDone}>
                Guardei a nova chave
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
