import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVault } from '../contexts/VaultContext';
import { apiGet } from '../lib/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { ShieldCheck, Copy, Check, Lock } from 'lucide-react';

const STEPS = { PASSWORD: 1, MNEMONIC: 2, CONFIRM: 3 };

export default function VaultSetup() {
  const navigate = useNavigate();
  const { setupVault } = useVault();

  const [step, setStep] = useState(STEPS.PASSWORD);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('A senha deve ter ao menos 8 caracteres'); return; }
    if (password !== confirmPassword) { setError('As senhas não coincidem'); return; }

    setLoading(true);
    try {
      const generatedMnemonic = await setupVault(password);
      setMnemonic(generatedMnemonic);
      setStep(STEPS.MNEMONIC);
    } catch {
      setError('Erro ao configurar o cofre. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      // Check if there are existing plaintext expenses to migrate
      const currentYear = new Date().getFullYear();
      const res = await apiGet(`/expenses?year=${currentYear}`);
      if (res.ok) {
        const expenses = await res.json();
        const needsMigration = expenses.some(e => !e.encrypted && e.description);
        if (needsMigration) {
          navigate('/vault/migrate');
          return;
        }
      }
      navigate('/dashboard');
    } catch {
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const words = mnemonic ? mnemonic.split(' ') : [];

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <ShieldCheck className="h-12 w-12 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Configurar Cofre</h1>
          <p className="text-muted-foreground text-sm">
            Seus dados financeiros serão criptografados localmente antes de serem enviados ao servidor.
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex gap-2 justify-center">
          {[1, 2, 3].map(n => (
            <div key={n} className={`h-2 w-8 rounded-full transition-colors ${step >= n ? 'bg-primary' : 'bg-muted'}`} />
          ))}
        </div>

        {step === STEPS.PASSWORD && (
          <form onSubmit={handleSetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Senha do cofre</Label>
              <Input
                id="password"
                type="password"
                placeholder="Mínimo 8 caracteres"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirmar senha</Label>
              <Input
                id="confirm"
                type="password"
                placeholder="Repita a senha"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <p className="text-xs text-muted-foreground">
              Esta senha é diferente da sua conta Google. Ela protege seus dados financeiros e não pode ser recuperada pelo servidor.
            </p>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Configurando...' : 'Continuar'}
            </Button>
          </form>
        )}

        {step === STEPS.MNEMONIC && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 p-4 space-y-3">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                Chave de recuperação — guarde em local seguro
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Se esquecer sua senha do cofre, estas 12 palavras são a única forma de recuperar seus dados. O servidor não armazena esta chave.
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
            <Button className="w-full" onClick={() => setStep(STEPS.CONFIRM)}>
              Guardei a chave de recuperação
            </Button>
          </div>
        )}

        {step === STEPS.CONFIRM && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="confirm-check"
                  checked={confirmed}
                  onChange={e => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 cursor-pointer"
                />
                <Label htmlFor="confirm-check" className="text-sm cursor-pointer leading-relaxed">
                  Confirmo que salvei as 12 palavras da chave de recuperação em local seguro e entendo que sem elas não será possível recuperar meus dados caso eu esqueça a senha do cofre.
                </Label>
              </div>
            </div>
            <Button className="w-full gap-2" disabled={!confirmed || loading} onClick={handleConfirm}>
              <Lock className="h-4 w-4" />
              {loading ? 'Aguarde...' : 'Entrar no app'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
