import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Progress } from "../components/ui/progress";
import { Badge } from "../components/ui/badge";
import { useAuth } from "../contexts/AuthContext";
import { useData } from "../contexts/DataContext";
import {
  computeSummary, computeMonthlyChart, computeCategoryChart,
  computeGoalsProgress, computeRecurring,
} from "../lib/aggregations";
import { CreditCard, TrendingUp, Calendar, RefreshCw, Wallet, Info } from "lucide-react";
import { Button } from "../components/ui/button";
import { sumIncomes } from "../lib/income";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());

export default function Dashboard() {
  const { user } = useAuth();
  const { expenses, incomes, categories, goals, loading, selectedYear, setSelectedYear } = useData();

  const now = new Date();
  // Mês dos cartões mensais: o mês atual, mas no ano selecionado — vendo
  // 2026 em janeiro de 2027, "Gasto Mensal" é jan/2026, não jan/2027.
  const currentMonth = `${selectedYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const summary       = useMemo(() => computeSummary(expenses, currentMonth, selectedYear, categories), [expenses, currentMonth, selectedYear, categories]);
  const monthlyChart  = useMemo(() => computeMonthlyChart(expenses, selectedYear), [expenses, selectedYear]);
  const categoryChart = useMemo(() => computeCategoryChart(expenses, selectedYear, null, categories), [expenses, selectedYear, categories]);
  const goalsProgress = useMemo(() => computeGoalsProgress(expenses, goals, categories, currentMonth), [expenses, goals, categories, currentMonth]);
  const recurring     = useMemo(() => computeRecurring(expenses, categories), [expenses, categories]);
  const incomeMonthly = useMemo(() => sumIncomes(incomes, { month: currentMonth }), [incomes, currentMonth]);
  const incomeYearly  = useMemo(() => sumIncomes(incomes, { year: selectedYear }), [incomes, selectedYear]);
  // Ano selecionado sem nenhum lançamento (ex.: virada de ano): avisa em
  // vez de mostrar tudo zerado e parecer que os dados sumiram.
  const selectedYearEmpty = (summary?.yearly?.count || 0) === 0 && incomeYearly === 0;
  const previousYear = (Number(selectedYear) - 1).toString();
  const balanceMonthly = incomeMonthly - (summary?.monthly?.total_brl || 0);
  const balanceYearly  = incomeYearly - (summary?.yearly?.total_brl || 0);

  const formatCurrency = (value) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-popover border rounded-lg p-3 shadow-lg">
          <p className="font-medium">{payload[0].payload.month_name || payload[0].name}</p>
          <p className="text-primary font-mono">{formatCurrency(payload[0].value)}</p>
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-pulse text-muted-foreground">Carregando dashboard...</div>
      </div>
    );
  }

  return (
    <div data-testid="dashboard-page" className="space-y-6 animate-fade-in">
      {selectedYearEmpty && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          <Info className="h-4 w-4 flex-shrink-0" />
          <span>
            Nenhum lançamento em {selectedYear} ainda — seus dados de outros anos
            continuam guardados, é só trocar o ano.
          </span>
          <Button variant="outline" size="sm" onClick={() => setSelectedYear(previousYear)}>
            Ver {previousYear}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Gasto Mensal</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">{formatCurrency(summary?.monthly?.total_brl)}</p>
            <p className="text-xs text-muted-foreground mt-1">{summary?.monthly?.count || 0} transações</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Receita Mensal</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono text-green-600 dark:text-green-400">{formatCurrency(incomeMonthly)}</p>
            <p className="text-xs text-muted-foreground mt-1">{formatCurrency(incomeYearly)} no ano</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saldo Mensal</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold font-mono ${balanceMonthly < 0 ? 'text-destructive' : 'text-green-600 dark:text-green-400'}`}>{formatCurrency(balanceMonthly)}</p>
            <p className="text-xs text-muted-foreground mt-1">{formatCurrency(balanceYearly)} no ano</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Gasto Anual</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">{formatCurrency(summary?.yearly?.total_brl)}</p>
            <p className="text-xs text-muted-foreground mt-1">{summary?.yearly?.count || 0} transações</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Média Mensal</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">{formatCurrency((summary?.yearly?.total_brl || 0) / 12)}</p>
            <p className="text-xs text-muted-foreground mt-1">Baseado no ano</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Gastos Mensais</CardTitle>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {years.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChart}>
                  <XAxis dataKey="month_name" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v / 1000}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="total_brl" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Gastos por Categoria</CardTitle></CardHeader>
          <CardContent>
            <div className="h-80">
              {categoryChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryChart} dataKey="total_brl" nameKey="name" cx="50%" cy="50%" outerRadius={100} innerRadius={60} paddingAngle={2} label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`} labelLine={false}>
                      {categoryChart.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">Nenhum gasto registrado</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {goalsProgress.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Progresso das Metas</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-6">
              {goalsProgress.map((goal) => (
                <div key={goal.goal_id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: goal.category_color }} />
                      <span className="font-medium">{goal.category_name}</span>
                    </div>
                    <span className="text-sm text-muted-foreground font-mono">
                      {formatCurrency(goal.spent)} / {formatCurrency(goal.monthly_limit)}
                    </span>
                  </div>
                  <Progress
                    value={goal.percentage}
                    className={`h-2 ${goal.percentage >= 100 ? '[&>div]:bg-destructive' : goal.percentage >= 80 ? '[&>div]:bg-yellow-500' : ''}`}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {recurring.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Gastos Recorrentes Detectados</CardTitle>
            </div>
            <Badge variant="secondary">{recurring.length} padrões</Badge>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">Identificamos estes gastos que aparecem regularmente.</p>
            <div className="space-y-4">
              {recurring.slice(0, 8).map((expense, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: expense.category_color }} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{expense.description}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{expense.category_name}</span><span>•</span><span>{expense.occurrences}x</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <Badge variant="outline" className="mb-1">{expense.frequency}</Badge>
                    <p className="font-mono font-medium text-sm">~{formatCurrency(expense.avg_value_brl)}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
