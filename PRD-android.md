# PRD — Budget Buddy Android
## Versão 1.0 | App React Native para Google Play Store

---

## 1. Visão Geral do Produto

**O que é:**
App Android de controle de gastos pessoais com criptografia end-to-end. Os dados ficam na conta Google do próprio usuário (Google Drive), nunca em servidores de terceiros. O desenvolvedor não tem acesso, custódia ou responsabilidade sobre os dados de ninguém.

**Para quem:**
Uso pessoal — usuário único por instalação, autenticado com conta Google própria.

**Objetivo principal:**
Registrar e visualizar gastos de cartão de crédito com privacidade total, acessível offline com sincronização automática pelo Google Drive.

**Diferencial arquitetural:**
- Zero backend próprio — app fala diretamente com Google Drive API
- Zero banco de dados do desenvolvedor — dados vivem no Drive do usuário
- Criptografia AES-256-GCM no device antes de qualquer upload
- Modelo idêntico ao web app Budget Buddy já existente

---

## 2. Decisões Técnicas Já Tomadas (não questionar)

### Stack
```
React Native com Expo SDK 52 (managed workflow)
Expo Router v4 (file-based routing, equivalente ao Next.js)
NativeWind v4 (Tailwind CSS para React Native)
TypeScript
```

### Armazenamento
```
Google Drive — pasta appDataFolder (oculta, só o app acessa)
Sem backend próprio
Sem Firebase
Sem MongoDB
```

### Autenticação
```
Google Sign-In via @react-native-google-signin/google-signin
Scopes: profile, email, drive.appdata
O accessToken do Google é usado diretamente para Google Drive API v3
Sem Firebase Auth (sem backend para validar token)
```

### Criptografia
```
Algoritmo: AES-256-GCM (autenticado)
Derivação: PBKDF2-SHA256, 600.000 iterações
Sub-chaves: HKDF-SHA256
Polyfill: react-native-quick-crypto (implementa Web Crypto API)
Port direto do crypto.js do web app (ver Seção 7)
DEK fica apenas em variável de módulo em memória — nunca persiste
```

### Gráficos
```
Victory Native (substitui Recharts do web)
```

### Listas
```
@shopify/flash-list (substitui map() + CSS do web)
```

### Cache local (APENAS para dados não-sensíveis)
```
react-native-mmkv
Uso: IDs dos arquivos no Drive, preferências de UI, filtro ativo
NUNCA armazenar DEK, senha, ou dados decriptados
```

---

## 3. Arquitetura de Dados — Google Drive

### Estrutura de arquivos no appDataFolder

```
appDataFolder/
├── vault.json              ← chaves do cofre (nunca contém DEK em plaintext)
├── categories.json         ← categorias do usuário (plaintext)
├── goals.json              ← metas de gastos (plaintext)
├── expenses_2024.json      ← gastos de 2024 (campos sensíveis criptografados)
├── expenses_2025.json      ← gastos de 2025
└── expenses_2026.json      ← gastos do ano corrente
```

### Formato vault.json
```json
{
  "salt": "<base64 32 bytes>",
  "auth_verifier": "<base64 32 bytes>",
  "wrapped_dek": "<base64 blob>",
  "recovery_salt": "<base64 32 bytes>",
  "wrapped_dek_recovery": "<base64 blob>",
  "created_at": "ISO-8601"
}
```

### Formato expenses_{year}.json
```json
[
  {
    "expense_id": "uuid-v4",
    "date": "2025-03-15",
    "category_id": "uuid-v4-ou-null",
    "encrypted": true,
    "description_enc": "<base64>",
    "value_usd_enc": "<base64>",
    "value_brl_enc": "<base64>",
    "created_at": "ISO-8601"
  }
]
```

### Formato categories.json
```json
[
  {
    "category_id": "uuid-v4",
    "name": "Alimentação",
    "color": "#FF6B6B",
    "icon": "utensils"
  }
]
```

### Formato goals.json
```json
[
  {
    "goal_id": "uuid-v4",
    "category_id": "uuid-v4",
    "monthly_limit": 500.00
  }
]
```

---

## 4. Arquitetura de Criptografia

Port direto do `crypto.js` do web app. Com o shim do `react-native-quick-crypto`, a API é idêntica. Única diferença: `btoa`/`atob` substituídos por `Buffer.from()`.

### Fluxo de desbloqueio
```
1. Usuário entra com Google → app recebe accessToken
2. App baixa vault.json do Drive
3. Usuário digita senha do cofre
4. masterKey = PBKDF2(senha + googleUserId, salt, 600k, SHA-256)
5. authVerifier = HKDF(masterKey, "verify") → comparar com vault.json
6. Se igual: encryptionKey = HKDF(masterKey, "encrypt")
7. DEK = AES-GCM-decrypt(encryptionKey, wrapped_dek)
8. DEK fica em variável de módulo — nunca sai da memória
```

### Fluxo de gravação de gasto
```
1. Usuário preenche formulário (description, value_usd, value_brl, date)
2. description_enc = AES-GCM-encrypt(DEK, description)
3. value_usd_enc  = AES-GCM-encrypt(DEK, String(value_usd))
4. value_brl_enc  = AES-GCM-encrypt(DEK, String(value_brl))
5. Objeto com campos _enc adicionado ao array em memória
6. Array serializado e escrito em expenses_{year}.json no Drive
```

### Recuperação de acesso (12 palavras BIP-39)
```
recoveryKey = PBKDF2(12palavras + googleUserId, recovery_salt, 600k)
DEK = AES-GCM-decrypt(recoveryKey, wrapped_dek_recovery)
Nova senha → novo masterKey → re-encripta DEK → grava vault.json
```

---

## 5. Google Drive API — Operações necessárias

Base URL: `https://www.googleapis.com/`
Header em todas as chamadas: `Authorization: Bearer {accessToken}`

### Listar arquivos do appDataFolder
```
GET /drive/v3/files
  ?spaces=appDataFolder
  &fields=files(id,name,modifiedTime)
```

### Baixar conteúdo de um arquivo
```
GET /drive/v3/files/{fileId}?alt=media
```

### Criar arquivo novo
```
POST /upload/drive/v3/files?uploadType=multipart
Content-Type: multipart/related

--boundary
Content-Type: application/json
{"name": "vault.json", "parents": ["appDataFolder"]}
--boundary
Content-Type: application/json
{...conteúdo do arquivo...}
```

### Atualizar arquivo existente
```
PATCH /upload/drive/v3/files/{fileId}?uploadType=media
Content-Type: application/json

{...novo conteúdo...}
```

### Deletar arquivo
```
DELETE /drive/v3/files/{fileId}
```

**Cache de IDs:** armazenar `{nome: fileId}` em MMKV para evitar listar arquivos a cada operação.

---

## 6. Escopo das Telas

### IN — implementar nesta versão

| Tela | Funcionalidades |
|------|----------------|
| **Login** | Botão "Entrar com Google", loading state |
| **Vault Setup** | Senha + confirmação, exibir 12 palavras em grid 3×4, botão copiar, checkbox de confirmação |
| **Vault Unlock** | Campo de senha, shake em senha errada, link "Esqueceu? Use as 12 palavras" |
| **Vault Recover** | Campo de 12 palavras + nova senha |
| **Dashboard** | Cards resumo mensal (BRL, USD, count), gráfico de barras mensal (12 meses), gráfico de pizza por categoria, alertas de meta |
| **Gastos** | Lista filtrada por mês/ano, criar gasto (bottom sheet), editar categoria, excluir |
| **Metas** | Cards de progresso por categoria, criar meta, excluir meta |
| **Perfil** | Info da conta Google, renovar chave de recuperação, botão "Apoiar no Ko-fi" (abre browser), logout, lock vault |

### OUT — fora do escopo v1.0

- Import/export CSV
- Análise de gastos recorrentes
- Múltiplos usuários no mesmo device
- Notificações push de alertas de meta
- Widget na home screen
- Suporte a iOS
- Modo offline completo (v1 requer conexão para sincronizar)

---

## 7. Arquivos de Referência do Web App

O web app Budget Buddy tem código que deve ser portado (não reescrito do zero).
Os arquivos estão em `/caminho/para/budget-buddy/frontend/src/`.

**Ler estes arquivos quando for implementar cada módulo:**

| Arquivo web | Módulo Android | O que portar |
|-------------|---------------|--------------|
| `lib/crypto.js` | `lib/crypto.ts` | Todas as funções — port quase 1:1 |
| `lib/aggregations.js` | `lib/aggregations.ts` | Todas as funções — port quase 1:1 |
| `lib/bip39-wordlist.js` | `lib/bip39-wordlist.ts` | Mesmo wordlist |
| `contexts/VaultContext.jsx` | `contexts/VaultContext.tsx` | Lógica de estado — adaptar para RN |
| `pages/VaultSetup.jsx` | `app/(vault)/setup.tsx` | Fluxo de 3 passos |
| `pages/VaultUnlock.jsx` | `app/(vault)/unlock.tsx` | Fluxo unlock + recover |
| `pages/Dashboard.jsx` | `app/(app)/dashboard.tsx` | Lógica de fetch + decrypt |
| `pages/Expenses.jsx` | `app/(app)/expenses.tsx` | CRUD sem CSV |
| `pages/Goals.jsx` | `app/(app)/goals.tsx` | Port direto |
| `pages/Profile.jsx` | `app/(app)/profile.tsx` | Port direto |

**Diferenças de adaptação obrigatórias:**

```typescript
// Web (não funciona no RN):
import { bufferToBase64 } from './crypto';
const b64 = bufferToBase64(buffer); // usa btoa()

// Android (usar Buffer):
const b64 = Buffer.from(new Uint8Array(buffer)).toString('base64');
const buf = Buffer.from(b64, 'base64').buffer;
```

```typescript
// Web: DEK em useRef dentro de React Context
const dekRef = useRef<ArrayBuffer | null>(null);

// Android: variável de módulo (fora do React)
let _dek: ArrayBuffer | null = null;
export const setDek = (d: ArrayBuffer) => { _dek = d; };
export const getDek = () => _dek;
export const clearDek = () => { _dek = null; };
```

```typescript
// Web: fetch wrapper com Firebase token
// Android: fetch wrapper com Google accessToken (sem Firebase)
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const getAccessToken = async () => {
  const tokens = await GoogleSignin.getTokens();
  return tokens.accessToken; // usado para Drive API
};
```

---

## 8. Estrutura de Pastas do Projeto

```
budget-buddy-android/
├── app/
│   ├── _layout.tsx              ← root layout, providers
│   ├── index.tsx                ← redirect para /login ou /dashboard
│   ├── login.tsx
│   ├── (vault)/
│   │   ├── _layout.tsx
│   │   ├── setup.tsx
│   │   ├── unlock.tsx
│   │   └── migrate.tsx          ← migração de dados do web app (opcional v1)
│   └── (app)/
│       ├── _layout.tsx          ← tab navigator (autenticado + vault unlocked)
│       ├── dashboard.tsx
│       ├── expenses.tsx
│       ├── goals.tsx
│       └── profile.tsx
├── lib/
│   ├── crypto.ts                ← port do crypto.js
│   ├── aggregations.ts          ← port do aggregations.js
│   ├── bip39-wordlist.ts        ← mesmo wordlist
│   ├── drive.ts                 ← Google Drive API client
│   └── storage.ts               ← MMKV wrapper (IDs de arquivo, prefs)
├── contexts/
│   ├── AuthContext.tsx           ← Google Sign-In state
│   ├── VaultContext.tsx          ← DEK, vault status
│   └── DataContext.tsx           ← expenses, categories, goals em memória
├── components/
│   ├── ExpenseCard.tsx
│   ├── GoalCard.tsx
│   ├── CategoryBadge.tsx
│   ├── MnemonicGrid.tsx          ← grid 3×4 das 12 palavras
│   └── charts/
│       ├── MonthlyBarChart.tsx
│       └── CategoryPieChart.tsx
├── hooks/
│   ├── useDrive.ts               ← operações Drive com loading/error
│   └── useVaultGuard.ts          ← redireciona se vault locked
├── index.js                      ← entry point com crypto shim
├── app.json
├── tailwind.config.js
└── tsconfig.json
```

---

## 9. Dependências (package.json)

```json
{
  "dependencies": {
    "expo": "~52.0.0",
    "expo-router": "~4.0.0",
    "expo-status-bar": "~2.0.0",
    "react": "18.3.1",
    "react-native": "0.76.0",
    "nativewind": "^4.1.0",
    "tailwindcss": "^3.4.0",
    "react-native-quick-crypto": "^0.7.6",
    "@react-native-google-signin/google-signin": "^13.0.0",
    "victory-native": "^37.0.0",
    "@shopify/flash-list": "^1.7.0",
    "react-native-mmkv": "^3.0.0",
    "react-native-safe-area-context": "4.12.0",
    "react-native-screens": "~4.3.0",
    "react-native-gesture-handler": "~2.20.0",
    "react-native-reanimated": "~3.16.0",
    "uuid": "^9.0.0",
    "buffer": "^6.0.3"
  },
  "devDependencies": {
    "@babel/core": "^7.25.0",
    "typescript": "^5.3.0"
  }
}
```

**Entry point com shims obrigatórios:**
```javascript
// index.js — deve ser o primeiro arquivo carregado
import 'react-native-quick-crypto/shim';
import { Buffer } from 'buffer';
globalThis.Buffer = Buffer;
import 'expo-router/entry';
```

---

## 10. Ordem de Implementação

### Fase 1 — Fundação (sem UI útil ainda)
1. `npx create-expo-app` + configurar NativeWind + TypeScript
2. Instalar e configurar `react-native-quick-crypto` + shims
3. Port de `crypto.ts` — testar round-trip no console:
   ```
   generateDEK → wrapDEK → unwrapDEK → bytes idênticos ✓
   encryptField → decryptField → texto original ✓
   generateMnemonicAsync → 12 palavras válidas ✓
   ```
4. Configurar Google Sign-In + scope `drive.appdata`
5. Implementar `lib/drive.ts` com as 5 operações Drive

### Fase 2 — Auth + Vault
6. `AuthContext.tsx` — login/logout Google
7. `VaultContext.tsx` — setup, unlock, recover, lock
8. Telas: login, vault/setup, vault/unlock
9. Navegação com guard: redirect para unlock se DEK não está em memória

### Fase 3 — Dados + Dashboard
10. `DataContext.tsx` — fetch + decrypt + cache em memória
11. Port de `aggregations.ts`
12. Tela dashboard com Victory Native

### Fase 4 — CRUD
13. Tela de gastos — lista (FlashList) + bottom sheet criar/editar
14. Tela de metas
15. Tela de perfil + renovar chave de recuperação

### Fase 5 — Play Store
16. Gerar keystore de release e assinar APK
17. App icon 512×512, screenshots
18. Escrever Privacy Policy (obrigatória — app lida com dados financeiros)
19. Preencher declaração de criptografia no Play Console
20. Submeter para review

---

## 11. Critérios de Aceitação por Tela

### Login
- [ ] Botão "Entrar com Google" funciona
- [ ] Após login, redireciona para vault/setup (primeira vez) ou vault/unlock
- [ ] Token de acesso ao Drive obtido corretamente

### Vault Setup
- [ ] Senha mínimo 8 caracteres com confirmação
- [ ] 12 palavras exibidas em grid 3×4, todas visíveis e válidas no wordlist BIP-39
- [ ] Botão copiar funciona
- [ ] vault.json criado no Drive appDataFolder após confirmação
- [ ] Redireciona para dashboard após confirmar

### Vault Unlock
- [ ] Campo de senha com botão mostrar/ocultar
- [ ] Animação de shake em senha errada
- [ ] Máximo 5 tentativas antes de bloquear por 30 segundos
- [ ] Link "Esqueceu?" abre tela de recuperação com 12 palavras

### Dashboard
- [ ] Totais corretos de mês atual (BRL e USD)
- [ ] Gráfico de barras com 12 meses do ano corrente
- [ ] Gráfico de pizza com categorias do mês atual
- [ ] Alerta visual em categorias acima de 80% e 100% da meta

### Gastos
- [ ] Lista ordenada por data descendente
- [ ] Filtro por mês e ano funcionando
- [ ] Criar gasto: data (date picker), categoria (opcional), descrição, valor BRL, valor USD
- [ ] Editar categoria de um gasto existente
- [ ] Excluir gasto com confirmação
- [ ] Dados criptografados no Drive antes de qualquer write

### Metas
- [ ] Card por categoria com barra de progresso
- [ ] Percentual calculado sobre gastos do mês atual
- [ ] Criar meta (categoria + valor limite mensal BRL)
- [ ] Excluir meta com confirmação

### Perfil
- [ ] Foto e nome da conta Google exibidos
- [ ] Fluxo de renovação de chave: confirmar senha atual → novas 12 palavras → vault.json atualizado no Drive
- [ ] Logout limpa DEK da memória e desautentica do Google
- [ ] Lock vault limpa DEK sem desautenticar

---

## 12. Modelo de Monetização

### Doações voluntárias via Ko-fi (link externo)

O app é **gratuito e sem anúncios**. A monetização é exclusivamente via doações voluntárias, sem compras dentro do app — portanto o Google não retém nenhuma porcentagem.

**Constante no código** (trocar quando criar a conta Ko-fi):
```typescript
// Trocar pelo username real antes de publicar
const KOFI_URL = 'https://ko-fi.com/budgetbuddyapp';
```

**Implementação na tela de Perfil:**
- Card com ícone Coffee, texto explicativo breve e botão "Apoiar no Ko-fi"
- `Linking.openURL(KOFI_URL)` — abre o browser nativo
- Nenhuma lógica de pagamento no app (zero responsabilidade de PCI/DSS)

**Por que Ko-fi:**
- Zero taxa em doações únicas (Stripe cobra ~2,9% + $0,30 por transação, Ko-fi absorve)
- Suporte a PIX, cartão de crédito e PayPal
- Sem necessidade de CNPJ para começar
- Dashboard simples para acompanhar apoiadores

**O que NÃO fazer:**
- Não usar Play Store Billing para doações (Google ficaria com 15–30%)
- Não prometer funcionalidades pagas futuras no app v1.0
- Não coletar e-mail dos doadores dentro do app (isso exigiria consentimento LGPD)

---

## 13. Requisitos de Privacidade e Play Store

### Privacy Policy (obrigatória)
Deve cobrir:
- Dados coletados: nenhum (os dados ficam no Drive do próprio usuário)
- Uso do Google Drive: apenas para armazenar arquivos do próprio usuário
- Criptografia: todos os dados financeiros são criptografados antes do upload
- Retenção: o app não retém dados — ficam no Drive do usuário

### Declaração de criptografia (EAR)
O app usa criptografia AES-256 para fins de privacidade do usuário, não para controle de acesso ou segurança nacional. Declaração padrão de "encryption for data security" é suficiente.

### Permissões necessárias no AndroidManifest
```xml
<uses-permission android:name="android.permission.INTERNET" />
<!-- Drive appdata não requer permissão explícita de storage -->
```

### Target SDK
- `targetSdkVersion`: 35 (exigência do Play Store em 2025)
- `minSdkVersion`: 26 (Android 8.0 — cobre 95%+ dos devices ativos)

---

## 13. O que NÃO fazer

- Não armazenar DEK em AsyncStorage, MMKV, SecureStore ou qualquer persistência
- Não armazenar dados decriptados em cache persistente
- Não usar Firebase (sem backend para validar token)
- Não criar backend próprio (objetivo é zero custódia de dados)
- Não implementar import/export CSV nesta versão
- Não usar Recharts (web only) — usar Victory Native
- Não usar componentes shadcn/ui (web only) — construir componentes nativos com NativeWind
- Não fazer queries ao servidor — toda agregação é client-side após decrypt
