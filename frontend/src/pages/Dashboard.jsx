import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Progress } from "../components/ui/progress";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { CreditCard, TrendingUp, Calendar, AlertTriangle, Bell, X, RefreshCw, CalendarClock } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from "recharts";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Dashboard({ user }) {
  const [summary, setSummary] = useState(null);
  const [monthlyChart, setMonthlyChart] = useState([]);
  const [categoryChart, setCategoryChart] = useState([]);
  const [goalsProgress, setGoalsProgress] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [recurringExpenses, setRecurringExpenses] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());

  useEffect(() => {
    fetchDashboardData();
  }, [selectedYear]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [summaryRes, monthlyRes, categoryRes, goalsRes, alertsRes, recurringRes] = await Promise.all([
        fetch(`${API}/dashboard/summary`, { credentials: "include" }),
        fetch(`${API}/dashboard/monthly-chart?year=${selectedYear}`, { credentials: "include" }),
        fetch(`${API}/dashboard/category-chart?year=${selectedYear}`, { credentials: "include" }),
        fetch(`${API}/dashboard/goals-progress`, { credentials: "include" }),
        fetch(`${API}/alerts`, { credentials: "include" }),
        fetch(`${API}/dashboard/recurring`, { credentials: "include" }),
      ]);

      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (monthlyRes.ok) setMonthlyChart(await monthlyRes.json());
      if (categoryRes.ok) setCategoryChart(await categoryRes.json());
      if (goalsRes.ok) setGoalsProgress(await goalsRes.json());
      if (alertsRes.ok) setAlerts(await alertsRes.json());
      if (recurringRes.ok) setRecurringExpenses(await recurringRes.json());
    } catch (error) {
      toast.error("Erro ao carregar dados do dashboard");
    } finally {
      setLoading(false);
    }
  };

  const dismissAlert = async (alertId) => {
    try {
      await fetch(`${API}/alerts/${alertId}/read`, {
        method: "PUT",
        credentials: "include",
      });
      setAlerts(alerts.filter((a) => a.alert_id !== alertId));
    } catch (error) {
      toast.error("Erro ao dispensar alerta");
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value || 0);
  };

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
      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.alert_id}
              data-testid={`alert-${alert.alert_id}`}
              className={`flex items-center justify-between p-4 rounded-lg border ${
                alert.percentage >= 100
                  ? "bg-destructive/10 border-destructive/30"
                  : "bg-yellow-500/10 border-yellow-500/30"
              }`}
            >
              <div className="flex items-center gap-3">
                <AlertTriangle
                  className={`h-5 w-5 ${
                    alert.percentage >= 100 ? "text-destructive" : "text-yellow-500"
                  }`}
                />
                <p className="text-sm font-medium">{alert.message}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => dismissAlert(alert.alert_id)}
                data-testid={`dismiss-alert-${alert.alert_id}`}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gasto Mensal
            </CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono" data-testid="monthly-total">
              {formatCurrency(summary?.monthly?.total_brl)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {summary?.monthly?.count || 0} transações
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gasto Anual
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono" data-testid="yearly-total">
              {formatCurrency(summary?.yearly?.total_brl)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {summary?.yearly?.count || 0} transações
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Média Mensal
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono" data-testid="monthly-average">
              {formatCurrency((summary?.yearly?.total_brl || 0) / 12)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Baseado no ano</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Alertas Ativos
            </CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono" data-testid="active-alerts">
              {alerts.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {goalsProgress.length} metas configuradas
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Chart */}
        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Gastos Mensais</CardTitle>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-32" data-testid="year-selector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            <div className="h-80" data-testid="monthly-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChart}>
                  <XAxis
                    dataKey="month_name"
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => `R$${value / 1000}k`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="total_brl"
                    fill="hsl(var(--primary))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Category Pie Chart */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Gastos por Categoria</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80" data-testid="category-chart">
              {categoryChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChart}
                      dataKey="total_brl"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      innerRadius={60}
                      paddingAngle={2}
                      label={({ name, percent }) =>
                        `${name} (${(percent * 100).toFixed(0)}%)`
                      }
                      labelLine={false}
                    >
                      {categoryChart.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  Nenhum gasto registrado
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Goals Progress */}
      {goalsProgress.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Progresso das Metas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6" data-testid="goals-progress">
              {goalsProgress.map((goal) => (
                <div key={goal.goal_id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: goal.category_color }}
                      />
                      <span className="font-medium">{goal.category_name}</span>
                    </div>
                    <span className="text-sm text-muted-foreground font-mono">
                      {formatCurrency(goal.spent)} / {formatCurrency(goal.monthly_limit)}
                    </span>
                  </div>
                  <Progress
                    value={goal.percentage}
                    className={`h-2 ${
                      goal.percentage >= 100
                        ? "[&>div]:bg-destructive"
                        : goal.percentage >= 80
                        ? "[&>div]:bg-yellow-500"
                        : ""
                    }`}
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {goal.percentage.toFixed(0)}% utilizado
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Categories */}
      {summary?.categories && summary.categories.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Categorias do Mês</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4" data-testid="top-categories">
              {summary.categories.slice(0, 5).map((cat, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="font-medium">{cat.name}</span>
                  </div>
                  <span className="font-mono font-medium">
                    {formatCurrency(cat.total_brl)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recurring Expenses Detection */}
      {recurringExpenses.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Gastos Recorrentes Detectados</CardTitle>
            </div>
            <Badge variant="secondary">{recurringExpenses.length} padrões</Badge>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Identificamos estes gastos que aparecem regularmente. Podem ser assinaturas ou despesas fixas.
            </p>
            <div className="space-y-4" data-testid="recurring-expenses">
              {recurringExpenses.slice(0, 8).map((expense, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: expense.category_color }}
                    />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{expense.description}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{expense.category_name}</span>
                        <span>•</span>
                        <span>{expense.occurrences}x</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <Badge variant="outline" className="mb-1">
                      {expense.frequency}
                    </Badge>
                    <p className="font-mono font-medium text-sm">
                      ~{formatCurrency(expense.avg_value_brl)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {recurringExpenses.length > 8 && (
              <p className="text-sm text-muted-foreground text-center mt-4">
                +{recurringExpenses.length - 8} mais padrões detectados
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
