import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVault } from '../contexts/VaultContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Copy, Check, Lock } from 'lucide-react';

const BRAND_BG = "linear-gradient(160deg, #3B0764 0%, #1e0438 60%, #0f0220 100%)";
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
    } catch (error) {
      if (error?.code === 'VAULT_ALREADY_EXISTS') {
        setError('Já existe um cofre para esta conta. Atualize a página para desbloqueá-lo.');
      } else if (error?.code === 'EXPENSE_DATA_WITHOUT_VAULT') {
        setError('Existem gastos salvos, mas o cofre não foi localizado. Não crie outro cofre; recupere o vault.json original no Google Drive.');
      } else {
        setError('Erro ao configurar o cofre. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const words = mnemonic ? mnemonic.split(' ') : [];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden"
      style={{ background: BRAND_BG }}>

      {/* Glow orbs */}
      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.12) 0%, transparent 70%)" }} />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)" }} />

      <div className="relative z-10 w-full max-w-md space-y-6">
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
            <h1 className="text-xl font-bold text-white">Configurar Cofre</h1>
            <p className="text-sm mt-0.5" style={{ color: "rgba(255,255,255,0.45)" }}>
              Seus dados serão criptografados com sua senha
            </p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex gap-2 justify-center">
          {[1, 2, 3].map(n => (
            <div key={n} className="h-1.5 w-10 rounded-full transition-all"
              style={{ background: step >= n ? "#fb923c" : "rgba(255,255,255,0.15)" }} />
          ))}
        </div>

        {/* Form card */}
        <div className="rounded-2xl p-6 space-y-4"
          style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" }}>

          {step === STEPS.PASSWORD && (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Senha do cofre</Label>
                <Input
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoFocus
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/30 focus-visible:ring-orange-400"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Confirmar senha</Label>
                <Input
                  type="password"
                  placeholder="Repita a senha"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/30 focus-visible:ring-orange-400"
                />
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
                Esta senha protege seus dados financeiros e não pode ser recuperada remotamente.
              </p>
              <button type="submit" disabled={loading}
                className="w-full h-11 rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-60"
                style={{ background: "#fff", color: "#1e0438" }}>
                {loading ? 'Configurando…' : 'Continuar'}
              </button>
            </form>
          )}

          {step === STEPS.MNEMONIC && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 space-y-3"
                style={{ background: "rgba(251,146,60,0.12)", border: "1px solid rgba(251,146,60,0.25)" }}>
                <p className="text-sm font-semibold" style={{ color: "#fbbf24" }}>
                  Chave de recuperação — guarde em local seguro
                </p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                  Se esquecer a senha, estas 12 palavras são a única forma de recuperar seus dados.
                </p>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {words.map((word, i) => (
                    <div key={i} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm"
                      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.1)" }}>
                      <span className="text-xs w-4 shrink-0" style={{ color: "rgba(251,146,60,0.7)" }}>{i + 1}.</span>
                      <span className="font-mono font-medium text-white text-xs">{word}</span>
                    </div>
                  ))}
                </div>
              </div>
              <button onClick={handleCopy}
                className="w-full flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-medium transition-all"
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: copied ? "#86efac" : "rgba(255,255,255,0.75)" }}>
                {copied ? <><Check className="h-4 w-4" /> Copiado!</> : <><Copy className="h-4 w-4" /> Copiar palavras</>}
              </button>
              <button onClick={() => setStep(STEPS.CONFIRM)}
                className="w-full h-11 rounded-xl font-semibold text-sm transition-all active:scale-95"
                style={{ background: "#fff", color: "#1e0438" }}>
                Guardei a chave de recuperação
              </button>
            </div>
          )}

          {step === STEPS.CONFIRM && (
            <div className="space-y-4">
              <div className="rounded-xl p-4 space-y-3"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={e => setConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 cursor-pointer accent-orange-400"
                  />
                  <span className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
                    Confirmo que salvei as 12 palavras em local seguro e entendo que sem elas não poderei recuperar meus dados caso esqueça a senha.
                  </span>
                </label>
              </div>
              <button
                disabled={!confirmed}
                onClick={() => navigate('/dashboard')}
                className="w-full flex items-center justify-center gap-2 h-11 rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-40"
                style={{ background: "#fff", color: "#1e0438" }}>
                <Lock className="h-4 w-4" />
                Entrar no app
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
