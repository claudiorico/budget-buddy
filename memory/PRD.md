# Budget Buddy - Credit Card Expense Tracker

## Problem Statement
Criar um aplicativo para acompanhar os gastos de cartão de crédito, onde o usuário possa importar um extrato CSV (data, descrição, valor dólar, valor real), categorizar gastos, inserir/remover despesas, com categorias padrão (mercado, compras, presente, gasolina, casa, outros) e personalizadas. Dashboard com gráficos mensais e anuais por categoria, metas de gastos por categoria com alertas, login com Google Authentication.

## User Personas
1. **Usuário Individual** - Pessoa que quer controlar gastos de cartão de crédito com visualizações detalhadas

## Core Requirements (Static)
- Autenticação via Google (Emergent Auth)
- Importação de CSV com colunas: data, descrição, valor dólar, valor real
- CRUD de gastos com categorização
- Categorias padrão + personalizadas
- Dashboard com gráficos (mensal/anual por categoria)
- Metas de gastos por categoria
- Alertas quando atingir 80% e 100% do limite
- Tema claro/escuro com toggle
- Moeda principal: BRL
- **Detecção automática de gastos recorrentes** (assinaturas/despesas fixas)

## What's Been Implemented (January 2025)

### Backend (FastAPI + MongoDB)
- [x] Emergent Google Auth integration
- [x] User management with sessions
- [x] Categories CRUD (6 default categories created on signup)
- [x] Expenses CRUD with filtering (year, month, category)
- [x] CSV import with multiple date formats support
- [x] Spending goals CRUD
- [x] Alerts system (80% and 100% thresholds)
- [x] Dashboard endpoints (summary, monthly/yearly charts, category breakdown)
- [x] **Recurring expenses detection** - analyzes expense patterns to identify subscriptions

### Frontend (React + Tailwind + Shadcn UI)
- [x] Login page with Google Auth
- [x] Protected routes with session management
- [x] Responsive layout with sidebar navigation
- [x] Dashboard with summary cards, bar chart, pie chart
- [x] **Recurring expenses section** - shows detected patterns with frequency, avg value
- [x] Expenses page with table, search, filters, add/edit/delete
- [x] Categories page with color/icon picker
- [x] Goals page with progress tracking
- [x] Theme toggle (dark/light)
- [x] Toast notifications

### Bug Fixes
- [x] Fixed CORS issue for credentials mode
- [x] Fixed Select.Item empty value error

### Design
- Neo-Fintech theme with green primary color
- Fonts: Outfit (headings), Plus Jakarta Sans (body), JetBrains Mono (data)
- Responsive design (mobile, tablet, desktop)

## Prioritized Backlog
### P0 (MVP - Done)
- [x] All core features implemented
- [x] Recurring expenses detection

### P1 (Next Phase)
- [ ] Edit categories (name, color, icon)
- [ ] Bulk categorization of expenses
- [ ] Export to PDF/Excel
- [ ] Date range filters for reports

### P2 (Future)
- [ ] Budget recommendations based on spending patterns
- [ ] Multiple card support
- [ ] Currency conversion settings
- [ ] Notifications push for upcoming recurring expenses

## Next Action Items
1. Test full auth flow with real Google login
2. Add edit functionality for categories
3. Implement bulk expense categorization
4. Add export functionality (PDF/Excel)
