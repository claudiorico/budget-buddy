import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useVault } from "../contexts/VaultContext";
import {
  ShieldCheck, CloudOff, Lock, EyeOff, BarChart2,
  Tag, Target, RefreshCw, FileText, Heart,
} from "lucide-react";
import { Button } from "../components/ui/button";

const BRAND_BG = "linear-gradient(160deg, #3B0764 0%, #1e0438 55%, #0f0220 100%)";

const FEATURES = [
  { icon: BarChart2, title: "Dashboard inteligente",      description: "Visualize gastos por categoria, período e metas em um só lugar." },
  { icon: Tag,       title: "Categorias personalizadas",  description: "Organize despesas com categorias e ícones personalizados." },
  { icon: Target,    title: "Metas mensais",              description: "Defina limites por categoria e acompanhe seu orçamento." },
  { icon: RefreshCw, title: "Sync Google Drive",          description: "Backup criptografado automático no seu Google Drive." },
  { icon: FileText,  title: "Importação CSV",             description: "Importe extratos do banco e categorize seus gastos." },
  { icon: ShieldCheck, title: "Zero-knowledge",           description: "Seus dados nunca passam por servidores externos." },
];

const SECURITY = [
  { icon: Lock,      title: "Cofre local",    description: "Gastos cifrados com AES-256-GCM diretamente no seu navegador." },
  { icon: EyeOff,    title: "Zero-knowledge", description: "Nem nós sabemos o que você gasta. A chave fica só com você." },
  { icon: CloudOff,  title: "Sem servidor",   description: "Sem banco de dados externo. Backup cifrado direto no Drive." },
];

export default function Landing() {
  const { user } = useAuth();
  const { vaultStatus } = useVault();
  const loginDestination = user && vaultStatus === "unlocked" ? "/dashboard" : "/login";

  return (
    <div className="min-h-screen text-foreground flex flex-col">

      {/* ── Navbar dark ─────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-50 border-b"
        style={{ background: "rgba(15,2,32,0.92)", borderColor: "rgba(255,255,255,0.08)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
      >
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl overflow-hidden flex-shrink-0">
              <img src="/brand-icon.png" alt="Logo" className="w-full h-full object-cover" />
            </div>
            <span className="text-base font-bold tracking-tight text-white">Gestão Financeira</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/privacy" className="text-sm hidden sm:block" style={{ color: "rgba(255,255,255,0.45)" }}>
              Privacidade
            </Link>
            <Link
              to={loginDestination}
              className="text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
              style={{ background: "rgba(255,255,255,0.12)", color: "#fff", border: "1px solid rgba(255,255,255,0.15)" }}
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero (dark brand) ─────────────────────────────────── */}
      <section
        className="relative flex flex-col items-center justify-center text-center px-4 pt-20 pb-28 overflow-hidden"
        style={{ background: BRAND_BG }}
      >
        {/* Glow orbs */}
        <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(249,115,22,0.15) 0%, transparent 70%)" }} />
        <div className="absolute -bottom-16 -left-16 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(139,92,246,0.18) 0%, transparent 70%)" }} />

        <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center gap-6">
          {/* Brand icon */}
          <div className="relative">
            <div className="absolute inset-0 rounded-3xl scale-110"
              style={{ filter: "blur(24px)", background: "rgba(249,115,22,0.3)" }} />
            <div className="relative w-24 h-24 rounded-3xl overflow-hidden shadow-2xl"
              style={{ border: "1.5px solid rgba(249,115,22,0.35)" }}>
              <img src="/brand-icon.png" alt="" className="w-full h-full object-cover" />
            </div>
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
            style={{ border: "1px solid rgba(249,115,22,0.3)", background: "rgba(249,115,22,0.08)", color: "rgba(255,200,100,0.9)" }}>
            <Lock className="h-3.5 w-3.5" />
            Seus dados ficam só no seu dispositivo
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white">
            Seus gastos.{" "}
            <span style={{ color: "#fb923c" }}>Só seus.</span>
          </h1>

          <p className="text-lg text-white/60 max-w-2xl leading-relaxed">
            Controle financeiro pessoal com criptografia AES-256 no seu navegador.
            Backup automático no Google Drive. Sem banco de dados, sem rastreamento.
          </p>

          <Link
            to={loginDestination}
            className="inline-flex items-center gap-2.5 h-13 px-8 py-3.5 rounded-2xl font-semibold text-base transition-all active:scale-95"
            style={{ background: "#ffffff", color: "#1e0438" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Entrar com Google — grátis
          </Link>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm" style={{ color: "rgba(255,255,255,0.45)" }}>
            <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" style={{ color: "#fb923c" }} /> AES-256 local</span>
            <span className="flex items-center gap-1.5"><RefreshCw className="h-4 w-4" style={{ color: "#fb923c" }} /> Backup Google Drive</span>
            <span className="flex items-center gap-1.5"><Heart className="h-4 w-4" style={{ color: "#fb923c" }} /> Gratuito</span>
          </div>
        </div>
      </section>

      {/* ── Transition wave ────────────────────────────────────── */}
      <div style={{ background: "linear-gradient(to bottom, #0f0220 0%, hsl(210,40%,98%) 100%)", height: 80 }} />

      {/* ── Security section (light) ───────────────────────────── */}
      <section className="py-16 border-y border-border bg-muted/40">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Seus dados nunca saem daqui</h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Privacidade por design. Sem servidores, sem rastreamento, sem surpresas.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {SECURITY.map((item) => (
              <div key={item.title} className="p-6 rounded-2xl bg-card border border-border hover:border-primary/40 transition-colors">
                <div className="p-2.5 bg-primary/10 rounded-xl w-fit mb-4">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features (light) ─────────────────────────────────── */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Tudo para gerenciar seus gastos</h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Dashboard, categorias, metas e relatórios. Disponível também no Android.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((item) => (
              <div key={item.title} className="p-5 rounded-2xl bg-card border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors group">
                <div className="p-2 bg-muted rounded-xl w-fit mb-3 group-hover:bg-primary/10 transition-colors">
                  <item.icon className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <h3 className="font-semibold mb-1.5">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Drive backup highlight (light) ──────────────────── */}
      <section className="py-16 px-4 bg-muted/40 border-t border-border">
        <div className="max-w-5xl mx-auto flex flex-col lg:flex-row gap-10 items-center">
          <div className="flex-1 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Backup seguro no Google Drive</h2>
            <p className="text-muted-foreground leading-relaxed">
              Seus dados são cifrados com sua senha antes de ir para o Drive.
              Nem o Google consegue ler. Restaure em qualquer dispositivo só com sua senha.
            </p>
            <ul className="space-y-2.5">
              {[
                "Backup automático a cada alteração",
                "Restauração com senha + frase de recuperação",
                "Criptografia ponta-a-ponta com sua chave",
                "Funciona também no app Android",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm">
                  <ShieldCheck className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex-1 max-w-sm w-full">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm font-mono text-sm space-y-3">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-4">
                <RefreshCw className="h-3.5 w-3.5" />
                Google Drive — appDataFolder
              </div>
              {["vault.json", "expenses_2026.json", "categories.json", "goals.json"].map((f) => (
                <div key={f} className="flex items-center justify-between">
                  <span className="text-foreground">{f}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">AES-256-GCM</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Final CTA (dark brand) ──────────────────────────── */}
      <section className="py-20 px-4 text-center" style={{ background: BRAND_BG }}>
        <div className="max-w-xl mx-auto space-y-6">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Comece agora. É gratuito.
          </h2>
          <p style={{ color: "rgba(255,255,255,0.55)" }}>
            Sem cadastro extra. Entre com Google e crie seu cofre financeiro em minutos.
          </p>
          <Link
            to={loginDestination}
            className="inline-flex items-center justify-center h-12 px-10 rounded-2xl font-semibold text-base transition-all active:scale-95"
            style={{ background: "#ffffff", color: "#1e0438" }}
          >
            Criar meu cofre grátis
          </Link>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="border-t py-8 px-4" style={{ background: "#0a0118", borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm" style={{ color: "rgba(255,255,255,0.35)" }}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg overflow-hidden">
              <img src="/brand-icon.png" alt="" className="w-full h-full object-cover" />
            </div>
            <span>© {new Date().getFullYear()} Gestão Financeira</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-white/60 transition-colors">Privacidade</Link>
            <a href="https://github.com/claudiorico/budget-buddy" target="_blank" rel="noopener noreferrer" className="hover:text-white/60 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
