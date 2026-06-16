import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Loader2 } from "lucide-react";

export default function Login() {
  const { signIn, loading } = useAuth();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{ background: "linear-gradient(160deg, #3B0764 0%, #1e0438 60%, #0f0220 100%)" }}
    >
      {/* Decorative glow orbs */}
      <div
        className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.18) 0%, transparent 70%)" }}
      />
      <div
        className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%)" }}
      />

      {/* Back link */}
      <div className="absolute top-4 left-4 z-10">
        <Link
          to="/"
          className="text-sm px-3 py-1.5 rounded-lg transition-colors"
          style={{ color: "rgba(255,255,255,0.45)" }}
          onMouseEnter={e => (e.target.style.color = "rgba(255,255,255,0.75)")}
          onMouseLeave={e => (e.target.style.color = "rgba(255,255,255,0.45)")}
        >
          ← Voltar
        </Link>
      </div>

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center gap-8">
        {/* App icon hero */}
        <div className="flex flex-col items-center gap-5">
          <div className="relative">
            {/* Orange glow behind icon */}
            <div
              className="absolute inset-0 rounded-3xl scale-110"
              style={{ filter: "blur(24px)", background: "rgba(249,115,22,0.35)" }}
            />
            <div className="relative w-28 h-28 rounded-3xl overflow-hidden shadow-2xl"
              style={{ border: "1.5px solid rgba(249,115,22,0.35)" }}
            >
              <img
                src="/brand-icon.png"
                alt="Gestão Financeira"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Gestão Financeira
            </h1>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>
              Seus dados, só seus. Sem servidor.
            </p>
          </div>
        </div>

        {/* Login card */}
        <div
          className="w-full rounded-2xl p-6 space-y-5"
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.1)",
            WebkitBackdropFilter: "blur(20px)",
            backdropFilter: "blur(20px)",
          }}
        >
          <div className="text-center space-y-1">
            <h2 className="text-base font-semibold text-white">Entrar na sua conta</h2>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.45)" }}>
              Conecte o Google para acessar seu cofre financeiro
            </p>
          </div>

          <button
            data-testid="google-login-btn"
            onClick={signIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 h-12 rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-60 select-none"
            style={{ background: "#ffffff", color: "#1e0438" }}
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <GoogleColorLogo />
            )}
            {loading ? "Entrando…" : "Continuar com Google"}
          </button>

          <div className="flex flex-wrap gap-2 justify-center pt-1">
            {["🔒 AES-256", "☁️ Google Drive", "📊 Dashboard", "🎯 Metas", "🚫 Sem anúncios"].map((f) => (
              <span
                key={f}
                className="text-xs px-2.5 py-1 rounded-full"
                style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}
              >
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Privacy note */}
        <p className="text-center text-xs px-4" style={{ color: "rgba(255,255,255,0.3)" }}>
          Ao continuar você concorda com a{" "}
          <Link
            to="/privacy"
            className="underline underline-offset-4 transition-colors"
            style={{ color: "rgba(251,146,60,0.8)" }}
          >
            Política de Privacidade
          </Link>
          . Nenhum dado financeiro é enviado a servidores externos.
        </p>
      </div>
    </div>
  );
}

function GoogleColorLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}
