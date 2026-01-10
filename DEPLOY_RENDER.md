# Budget Buddy - Deploy na Render

## Pré-requisitos

1. Conta na [Render](https://render.com)
2. Conta no [MongoDB Atlas](https://www.mongodb.com/atlas) (banco gratuito)
3. Conta no [Firebase](https://console.firebase.google.com) (autenticação)
4. Código no GitHub

---

## Passo 1: Configurar Firebase Authentication

### 1.1 Criar Projeto Firebase
1. Acesse [Firebase Console](https://console.firebase.google.com)
2. Clique em **"Adicionar projeto"**
3. Nome: `budget-buddy` (ou outro de sua preferência)
4. Desative Google Analytics (opcional) e clique **"Criar projeto"**

### 1.2 Ativar Autenticação Google
1. No menu lateral, clique em **"Authentication"**
2. Clique em **"Começar"**
3. Na aba **"Sign-in method"**, clique em **"Google"**
4. Ative o toggle **"Ativar"**
5. Selecione um email de suporte
6. Clique em **"Salvar"**

### 1.3 Obter Configurações do Web App (Frontend)
1. Clique na engrenagem ⚙️ > **"Configurações do projeto"**
2. Role até **"Seus apps"** e clique no ícone **"</>"** (Web)
3. Nome: `budget-buddy-web`
4. Clique em **"Registrar app"**
5. Copie as configurações:
```javascript
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

### 1.4 Obter Service Account (Backend)
1. Ainda em **"Configurações do projeto"**
2. Clique na aba **"Contas de serviço"**
3. Clique em **"Gerar nova chave privada"**
4. Clique em **"Gerar chave"**
5. Um arquivo JSON será baixado (guarde-o com segurança!)
6. Abra o arquivo e copie todo o conteúdo JSON

---

## Passo 2: Criar Banco MongoDB Atlas (Gratuito)

1. Acesse [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Crie uma conta ou faça login
3. Clique em **"Build a Database"**
4. Escolha **"M0 FREE"** (gratuito)
5. Selecione a região mais próxima (São Paulo)
6. Clique em **"Create"**

### Configurar Acesso:
1. Em **"Database Access"** → **"Add New Database User"**
   - Username: `budgetbuddy`
   - Password: (gere uma senha forte, anote-a!)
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

## Passo 3: Deploy do Backend na Render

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
| `FIREBASE_CREDENTIALS_JSON` | `{"type":"service_account","project_id":"..."}` (cole o JSON completo do service account) |
| `CORS_ORIGINS` | (deixe vazio por enquanto, atualizar após deploy do frontend) |

6. Clique em **"Create Web Service"**
7. Aguarde o deploy (5-10 min)
8. Copie a URL gerada: `https://budgetbuddy-api.onrender.com`

---

## Passo 4: Deploy do Frontend na Render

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

4. Em **"Environment Variables"**, adicione as configurações do Firebase:

| Key | Value |
|-----|-------|
| `REACT_APP_BACKEND_URL` | `https://budgetbuddy-api.onrender.com` |
| `REACT_APP_FIREBASE_API_KEY` | `AIza...` (do passo 1.3) |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | `seu-projeto.firebaseapp.com` |
| `REACT_APP_FIREBASE_PROJECT_ID` | `seu-projeto` |
| `REACT_APP_FIREBASE_STORAGE_BUCKET` | `seu-projeto.appspot.com` |
| `REACT_APP_FIREBASE_MESSAGING_SENDER_ID` | `123456789` |
| `REACT_APP_FIREBASE_APP_ID` | `1:123456789:web:abc123` |

5. Clique em **"Create Web Service"**
6. Aguarde o deploy (5-10 min)
7. Copie a URL gerada: `https://budgetbuddy-frontend.onrender.com`

---

## Passo 5: Configurações Finais

### 5.1 Atualizar CORS do Backend
1. Vá ao serviço `budgetbuddy-api` no Render
2. Em **"Environment"**, atualize:
   ```
   CORS_ORIGINS=https://budgetbuddy-frontend.onrender.com
   ```
3. O serviço reiniciará automaticamente

### 5.2 Adicionar Domínio Autorizado no Firebase
1. No Firebase Console, vá em **"Authentication"**
2. Clique na aba **"Settings"** → **"Authorized domains"**
3. Clique em **"Add domain"**
4. Adicione: `budgetbuddy-frontend.onrender.com`
5. Clique em **"Add"**

---

## Passo 6: Testar

1. Acesse `https://budgetbuddy-frontend.onrender.com`
2. Clique em **"Continuar com Google"**
3. Faça login com sua conta Google
4. Teste as funcionalidades:
   - Importar CSV
   - Adicionar gastos
   - Criar categorias
   - Definir metas

---

## Troubleshooting

### Backend não inicia
```bash
# Verifique os logs no Render Dashboard
# Erros comuns:
- MONGO_URL incorreto ou senha errada
- FIREBASE_CREDENTIALS_JSON mal formatado (deve ser JSON válido em uma linha)
- Aspas escapadas incorretamente no JSON
```

### Login não funciona
```bash
# Verifique:
1. Domínio adicionado em Firebase > Authentication > Authorized domains
2. Google Sign-in ativado no Firebase
3. Variáveis REACT_APP_FIREBASE_* corretas no frontend
```

### Erro de CORS
```bash
# Verifique:
1. CORS_ORIGINS no backend inclui a URL exata do frontend
2. Sem barra final na URL (https://xxx.onrender.com, não https://xxx.onrender.com/)
```

### Frontend não conecta ao backend
```bash
# Verifique:
1. REACT_APP_BACKEND_URL está correto
2. Backend está rodando (acesse /api/ no navegador)
3. Sem barra final na URL
```

### Popup bloqueado no login
```bash
# O navegador pode bloquear popups. Soluções:
1. Permitir popups para o site
2. Desativar bloqueador de anúncios temporariamente
```

---

## Variáveis de Ambiente - Resumo

### Backend
| Variável | Descrição | Exemplo |
|----------|-----------|---------|
| `MONGO_URL` | Connection string do MongoDB Atlas | `mongodb+srv://user:pass@cluster.mongodb.net/` |
| `DB_NAME` | Nome do banco de dados | `budgetbuddy` |
| `FIREBASE_CREDENTIALS_JSON` | Service account JSON (uma linha) | `{"type":"service_account",...}` |
| `CORS_ORIGINS` | URLs permitidas (separadas por vírgula) | `https://budgetbuddy-frontend.onrender.com` |

### Frontend
| Variável | Descrição |
|----------|-----------|
| `REACT_APP_BACKEND_URL` | URL do backend |
| `REACT_APP_FIREBASE_API_KEY` | API Key do Firebase |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | Auth domain |
| `REACT_APP_FIREBASE_PROJECT_ID` | Project ID |
| `REACT_APP_FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `REACT_APP_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `REACT_APP_FIREBASE_APP_ID` | App ID |

---

## Custos

| Serviço | Plano Free | Limitações |
|---------|------------|------------|
| **Render** | 750 horas/mês | Serviço "dorme" após 15min inativo |
| **MongoDB Atlas** | 512MB storage | Cluster compartilhado |
| **Firebase Auth** | 10k usuários/mês | Ilimitado para Google Sign-in |

**Nota:** No plano gratuito da Render, o primeiro acesso após inatividade pode demorar ~30 segundos.

---

## Upgrade (Opcional)

Para melhor performance:

| Serviço | Plano Pago | Benefício |
|---------|------------|-----------|
| **Render Starter** | $7/mês | Não dorme, SSL custom |
| **MongoDB M10** | $57/mês | Dedicado, backups |
| **Domínio próprio** | ~$12/ano | Branding profissional |

---

## Checklist Final

- [ ] MongoDB Atlas configurado com usuário e network access
- [ ] Firebase projeto criado com Google Auth ativado
- [ ] Firebase service account JSON obtido
- [ ] Backend deployado com todas variáveis de ambiente
- [ ] Frontend deployado com todas variáveis Firebase
- [ ] CORS_ORIGINS atualizado no backend
- [ ] Domínio do frontend adicionado no Firebase Authorized domains
- [ ] Login testado e funcionando
- [ ] Importação de CSV testada
