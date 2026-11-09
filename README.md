# Budget Buddy

Aplicativo para controle de gastos de cartão de crédito.

## Funcionalidades

- Login com Google
- Importação de extratos PDF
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

## Importação de extratos

Na tela **Gastos**, use **Importar PDF** para selecionar um extrato bancário ou de cartão com texto selecionável. O processamento acontece localmente no navegador; o PDF não é enviado para um servidor.

PDFs escaneados, que contêm apenas imagens, ainda não são suportados.

O parser identifica linhas no formato data + descrição + valor. Como os layouts dos bancos variam, é recomendável revisar os lançamentos importados antes de usá-los.

O parser CSV anterior permanece no código como compatibilidade técnica, mas não é mais exposto na interface.

### Formato CSV legado

```csv
Data;Descricao;ValorDolar;ValorReal
24/12/2025;Supermercado;0;156,84
22/12/2025;Netflix;15,99;79,95
```

- Separador: `;` (ponto-e-vírgula)
- Data: DD/MM/YYYY
- Valores: formato brasileiro (vírgula decimal)
