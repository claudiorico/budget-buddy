import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "../components/ui/button";

const Section = ({ title, children }) => (
  <div className="space-y-3">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="text-muted-foreground leading-relaxed space-y-2">{children}</div>
  </div>
);

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild className="rounded-xl">
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-primary rounded-xl">
              <img src="/logo-mark.svg" alt="Logo" className="h-5 w-5 brightness-0 invert" />
            </div>
            <span className="font-bold">Gestão Financeira</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12 space-y-10">
        {/* Title */}
        <div className="space-y-4">
          <div className="p-3 bg-primary/10 rounded-2xl w-fit">
            <ShieldCheck className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Política de Privacidade</h1>
          <p className="text-sm text-muted-foreground">Última atualização: junho de 2026 — Gestão Financeira</p>
        </div>

        {/* Callout */}
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="font-semibold text-primary mb-1">Princípio fundamental: seus dados ficam com você</p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            O Gestão Financeira é um aplicativo <strong>local-first</strong>. Todos os seus dados financeiros são
            criptografados com AES-256-GCM diretamente no seu dispositivo, usando uma chave derivada da sua senha.
            Nenhum servidor externo armazena ou processa seus dados pessoais.
          </p>
        </div>

        <div className="space-y-8">
          <Section title="1. Dados que coletamos">
            <p>
              <strong>Dados de autenticação Google:</strong> Ao fazer login com Google, obtemos seu nome, e-mail,
              foto de perfil e identificador único (sub). Esses dados são usados apenas para identificar sua conta
              e derivar sua chave de criptografia. Não os enviamos para nenhum servidor próprio.
            </p>
            <p>
              <strong>Dados financeiros:</strong> Despesas, categorias e metas que você cadastra são armazenados
              exclusivamente no seu dispositivo (memória da sessão) e no seu Google Drive pessoal, criptografados.
            </p>
          </Section>

          <Section title="2. Armazenamento local">
            <p>
              Seus dados financeiros nunca saem do seu dispositivo sem criptografia. A chave de cifração é derivada
              da sua senha com PBKDF2 (600.000 iterações) e nunca é armazenada em disco ou transmitida.
            </p>
            <p>
              Usamos <code className="text-xs bg-muted px-1 py-0.5 rounded">sessionStorage</code> para manter sua sessão
              ativa enquanto o navegador está aberto, e <code className="text-xs bg-muted px-1 py-0.5 rounded">localStorage</code> apenas para
              identificadores de arquivos no Drive (nunca dados sensíveis).
            </p>
          </Section>

          <Section title="3. Backup no Google Drive">
            <p>
              Com sua autorização, o app salva seus dados no <strong>appDataFolder</strong> do seu Google Drive —
              uma pasta privada visível apenas a este aplicativo. Os arquivos são cifrados antes de serem enviados.
              O Google não consegue ler o conteúdo; nós tampouco.
            </p>
            <p>
              Você pode revogar o acesso ao Drive a qualquer momento em{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                myaccount.google.com/permissions
              </a>
              .
            </p>
          </Section>

          <Section title="4. Autenticação Google (OAuth 2.0)">
            <p>
              Utilizamos Google Identity Services (OAuth 2.0) para autenticação. O token de acesso é mantido
              apenas em memória durante a sessão e nunca é persistido em disco. Ao fechar o navegador, a sessão
              é encerrada.
            </p>
            <p>
              Os escopos solicitados são: <code className="text-xs bg-muted px-1 py-0.5 rounded">openid email profile</code> e{" "}
              <code className="text-xs bg-muted px-1 py-0.5 rounded">https://www.googleapis.com/auth/drive.appdata</code>.
            </p>
          </Section>

          <Section title="5. Cookies e rastreamento">
            <p>
              <strong>Não usamos cookies de rastreamento, analytics ou publicidade.</strong> Não há Google Analytics,
              Facebook Pixel, Hotjar ou qualquer ferramenta de monitoramento de comportamento. Não vendemos,
              compartilhamos ou monetizamos seus dados.
            </p>
          </Section>

          <Section title="6. Retenção e exclusão">
            <p>
              Seus dados financeiros existem apenas onde você os armazena: no seu dispositivo e no seu Google Drive.
              Para excluí-los, basta deletar os arquivos da pasta appDataFolder do Gestão Financeira no seu Drive,
              ou revogar o acesso do aplicativo.
            </p>
          </Section>

          <Section title="7. Código aberto">
            <p>
              O Gestão Financeira é um projeto de código aberto. Você pode auditar todo o código-fonte para verificar
              que não há coleta oculta de dados. A implementação da criptografia é totalmente transparente e baseada
              em padrões abertos (BIP-39, AES-256-GCM, PBKDF2).
            </p>
          </Section>

          <Section title="8. Alterações nesta política">
            <p>
              Mudanças significativas serão comunicadas via atualização do aplicativo. A data no topo indica a versão
              mais recente desta política.
            </p>
          </Section>

          <Section title="9. Contato">
            <p>
              Dúvidas sobre privacidade:{" "}
              <a
                href="mailto:gestaodegastosapp@gmail.com"
                className="text-primary underline underline-offset-4"
              >
                gestaodegastosapp@gmail.com
              </a>
            </p>
          </Section>
        </div>

        <div className="pt-4 border-t border-border">
          <Button variant="ghost" asChild className="rounded-xl">
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar ao início
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
