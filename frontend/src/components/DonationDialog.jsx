import { useState } from "react";
import { Copy, Check, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Button } from "./ui/button";

// ── Dados de contato/doação (espelho de lib/contact.ts do Android) ─────────────
const PIX_KEY       = '0fd1dcd7-4db0-4888-bd44-6384b7d3d888';
const PIX_KEY_TYPE  = 'aleatória (UUID)';
const PIX_RECIPIENT = 'Claudio Luciano Rico';
const PIX_INSTITUTION = 'Nubank';

const BTC_ADDRESS = 'bc1qtf0y90vgxvq39wvypddzm034jz7c62xj7pf64x';
const BTC_NETWORK = 'Bitcoin (BTC)';

// ──────────────────────────────────────────────────────────────────────────────

export function DonationDialog({ trigger }) {
  const [tab, setTab] = useState('pix');
  const [copied, setCopied] = useState(false);

  const qrValue = tab === 'pix' ? PIX_KEY : `bitcoin:${BTC_ADDRESS}`;
  const copyValue = tab === 'pix' ? PIX_KEY : BTC_ADDRESS;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* fallback silencioso */ }
  };

  const handleTabChange = (next) => {
    setTab(next);
    setCopied(false);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" className="rounded-xl" title="Apoiar o projeto">
            <span className="text-base">💚</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-xs rounded-2xl p-0 overflow-hidden gap-0">
        {/* Header */}
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-base font-semibold">Apoie o desenvolvedor</DialogTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            O app é grátis e sem anúncios. Se ele te ajuda, considere contribuir.
          </p>
        </DialogHeader>

        <div className="px-5 pb-5 space-y-4">
          {/* Tabs PIX / BTC */}
          <div className="flex bg-muted rounded-xl p-1 gap-1">
            {[
              { id: 'pix', label: 'PIX',     emoji: '💸' },
              { id: 'btc', label: 'Bitcoin',  emoji: '₿'  },
            ].map(({ id, label, emoji }) => (
              <button
                key={id}
                onClick={() => handleTabChange(id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  tab === id
                    ? 'bg-card text-primary shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{emoji}</span>
                {label}
              </button>
            ))}
          </div>

          {/* QR Code */}
          <div className="flex items-center justify-center p-5 bg-white dark:bg-gray-900 rounded-2xl border border-border">
            <QRCodeSVG
              value={qrValue}
              size={180}
              level="M"
              includeMargin={false}
              className="dark:hidden"
            />
            <QRCodeSVG
              value={qrValue}
              size={180}
              level="M"
              includeMargin={false}
              fgColor="#F3F4F6"
              bgColor="#111827"
              className="hidden dark:block"
            />
          </div>

          {/* Detalhes */}
          <div className="bg-muted/50 rounded-xl p-4 space-y-3">
            {tab === 'pix' ? (
              <>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Recebedor</p>
                  <p className="text-sm font-medium">{PIX_RECIPIENT} · {PIX_INSTITUTION}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Chave PIX ({PIX_KEY_TYPE})</p>
                  <p className="text-xs font-mono text-foreground break-all select-all">{PIX_KEY}</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Rede</p>
                  <p className="text-sm font-medium">{BTC_NETWORK}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Endereço</p>
                  <p className="text-xs font-mono text-foreground break-all select-all">{BTC_ADDRESS}</p>
                </div>
              </>
            )}
          </div>

          {/* Botão copiar */}
          <button
            onClick={handleCopy}
            className={`w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold transition-colors ${
              copied
                ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            }`}
          >
            {copied ? (
              <><Check className="h-4 w-4" /> Copiado!</>
            ) : (
              <><Copy className="h-4 w-4" /> {tab === 'pix' ? 'Copiar chave PIX' : 'Copiar endereço'}</>
            )}
          </button>

          <p className="text-xs text-muted-foreground text-center px-2">
            {tab === 'pix'
              ? 'Aponte a câmera do banco para o QR Code ou cole a chave no app.'
              : 'Envie apenas Bitcoin (BTC). Outros ativos serão perdidos para sempre.'}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
