# Budget Buddy - Deploy na Render

## Pré-requisitos

1. Conta na [Render](https://render.com)
2. Conta no [MongoDB Atlas](https://www.mongodb.com/atlas) (banco gratuito)
3. Código no GitHub (use "Save to GitHub" na Emergent)

---

## Passo 1: Criar Banco MongoDB Atlas (Gratuito)

1. Acesse [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Crie uma conta ou faça login
3. Clique em **"Build a Database"**
4. Escolha **"M0 FREE"** (gratuito)
5. Selecione a região mais próxima (São Paulo)
6. Clique em **"Create"**

### Configurar Acesso:
1. Em **"Database Access"** → **"Add New Database User"**
   - Username: `budgetbuddy`
   - Password: (gere uma senha forte)
   - Clique **"Add User"**

2. Em **"Network Access"** → **"Add IP Address"**
   - Clique **"Allow Access from Anywhere"** (0.0.0.0/0)
   - Clique **"Confirm"**

3. Em **"Database"** → **"Connect"** → **"Drivers"**
   - Copie a connection string:
   ```
   mongodb+srv://budgetbuddy:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
   - Substitua `<password>` pela senha criada

---

## Passo 2: Deploy do Backend na Render

1. Acesse [Render Dashboard](https://dashboard.render.com)
2. Clique em **"New +"** → **"Web Service"**
3. Conecte seu repositório GitHub
4. Configure:

| Campo | Valor |
|-------|-------|
| **Name** | `budgetbuddy-api` |
| **Region** | Ohio (ou mais próximo) |
| **Branch** | `main` |
| **Root Directory** | `backend` |
| **Runtime** | `Docker` |
| **Instance Type** | `Free` |

5. Em **"Environment Variables"**, adicione:

| Key | Value |
|-----|-------|
| `MONGO_URL` | `mongodb+srv://budgetbuddy:SENHA@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority` |
| `DB_NAME` | `budgetbuddy` |
| `CORS_ORIGINS` | `https://budgetbuddy-frontend.onrender.com` (ajuste após criar frontend) |

6. Clique em **"Create Web Service"**
7. Aguarde o deploy (5-10 min)
8. Copie a URL gerada: `https://budgetbuddy-api.onrender.com`

---

## Passo 3: Deploy do Frontend na Render

1. Clique em **"New +"** → **"Web Service"**
2. Selecione o mesmo repositório
3. Configure:

| Campo | Valor |
|-------|-------|
| **Name** | `budgetbuddy-frontend` |
| **Region** | Mesma do backend |
| **Branch** | `main` |
| **Root Directory** | `frontend` |
| **Runtime** | `Docker` |
| **Instance Type** | `Free` |

4. Em **"Environment Variables"**, adicione:

| Key | Value |
|-----|-------|
| `REACT_APP_BACKEND_URL` | `https://budgetbuddy-api.onrender.com` |

5. Clique em **"Create Web Service"**
6. Aguarde o deploy (5-10 min)

---

## Passo 4: Atualizar CORS do Backend

Após o frontend estar online:

1. Vá ao serviço do backend no Render
2. Em **"Environment"**, atualize:
   ```
   CORS_ORIGINS=https://budgetbuddy-frontend.onrender.com
   ```
3. O serviço reiniciará automaticamente

---

## Passo 5: Testar

1. Acesse `https://budgetbuddy-frontend.onrender.com`
2. Faça login com Google
3. Teste as funcionalidades

---

## Troubleshooting

### Backend não inicia
- Verifique os logs em **"Logs"** no dashboard
- Confirme que MONGO_URL está correto
- Teste a conexão do MongoDB Atlas

### Frontend não conecta ao backend
- Verifique se REACT_APP_BACKEND_URL está correto
- Confirme que CORS_ORIGINS inclui a URL do frontend
- Verifique se o backend está rodando (acesse /api/)

### Login não funciona
O Google Auth da Emergent não funcionará em domínios externos. Você precisará:
1. Criar um projeto no [Google Cloud Console](https://console.cloud.google.com)
2. Configurar OAuth 2.0 com as novas URLs
3. Atualizar o código para usar suas credenciais Google

---

## Custos

| Serviço | Plano Free |
|---------|------------|
| **Render** | 750 horas/mês (suficiente para 1 app) |
| **MongoDB Atlas** | 512MB storage, compartilhado |

**Nota:** No plano gratuito da Render, o serviço "dorme" após 15 min de inatividade. O primeiro acesso pode demorar ~30 segundos para "acordar".

---

## Upgrade (Opcional)

Para melhor performance:
- **Render Starter** ($7/mês): Não dorme, mais recursos
- **MongoDB M10** ($57/mês): Dedicado, melhor performance
