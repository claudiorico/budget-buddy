# Budget Buddy

Aplicativo para controle de gastos de cartão de crédito.

## Funcionalidades

- Login com Google
- Importação de extratos CSV
- Categorização de gastos
- Dashboard com gráficos mensais e anuais
- Metas de gastos por categoria
- Alertas de limite
- Detecção automática de gastos recorrentes
- Sincronização via Google Drive (sem backend próprio)
- Tema claro/escuro

## Tech Stack

- **Frontend:** React + Tailwind CSS + Shadcn/UI
- **Autenticação:** Google OAuth (Google Identity Services)
- **Armazenamento:** Google Drive (appDataFolder) — criptografado de ponta a ponta (AES-256-GCM + PBKDF2)
- **Sem backend e sem banco de dados:** todo o app é client-side, sincronizado entre web e Android pelo mesmo projeto Google Cloud

## Desenvolvimento Local

```bash
cd frontend
npm install
npm start
```

## Variáveis de Ambiente

### Frontend (`frontend/.env`)
```
REACT_APP_GOOGLE_CLIENT_ID=<web-client-id-do-google-cloud>
```

O Client ID deve pertencer ao mesmo projeto Google Cloud usado pelo app Android, com a origem do deploy web autorizada em "Authorized JavaScript origins".

## Deploy

Build de produção:

```bash
cd frontend
npm run build
```

A aplicação é publicada na [Vercel](https://vercel.com) como site estático (build da pasta `frontend`).

## Formato CSV para Importação

```csv
Data;Descricao;ValorDolar;ValorReal
24/12/2025;Supermercado;0;156,84
22/12/2025;Netflix;15,99;79,95
```

- Separador: `;` (ponto-e-vírgula)
- Data: DD/MM/YYYY
- Valores: formato brasileiro (vírgula decimal)
