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
- Tema claro/escuro

## Tech Stack

- **Frontend:** React + Tailwind CSS + Shadcn/UI
- **Backend:** FastAPI + Python
- **Banco:** MongoDB

## Deploy na Render

Veja o guia completo em [DEPLOY_RENDER.md](./DEPLOY_RENDER.md)

### Quick Start

1. Faça fork deste repositório
2. Crie um banco no [MongoDB Atlas](https://mongodb.com/atlas) (gratuito)
3. Na Render, clique em **New** → **Blueprint**
4. Conecte este repositório
5. Configure as variáveis de ambiente:
   - `MONGO_URL`: Connection string do MongoDB Atlas
   - `CORS_ORIGINS`: URL do frontend (após deploy)
   - `REACT_APP_BACKEND_URL`: URL do backend (após deploy)

## Desenvolvimento Local

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn server:app --reload --port 8001

# Frontend
cd frontend
yarn install
yarn start
```

## Variáveis de Ambiente

### Backend (.env)
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=budgetbuddy
CORS_ORIGINS=http://localhost:3000
```

### Frontend (.env)
```
REACT_APP_BACKEND_URL=http://localhost:8001
```

## Formato CSV para Importação

```csv
Data;Descricao;ValorDolar;ValorReal
24/12/2025;Supermercado;0;156,84
22/12/2025;Netflix;15,99;79,95
```

- Separador: `;` (ponto-e-vírgula)
- Data: DD/MM/YYYY
- Valores: formato brasileiro (vírgula decimal)
