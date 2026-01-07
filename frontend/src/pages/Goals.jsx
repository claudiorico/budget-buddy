import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { Progress } from "../components/ui/progress";
import { toast } from "sonner";
import { Plus, Trash2, Target, AlertTriangle } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Goals({ user }) {
  const [goals, setGoals] = useState([]);
  const [goalsProgress, setGoalsProgress] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    category_id: "",
    monthly_limit: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [goalsRes, progressRes, categoriesRes] = await Promise.all([
        fetch(`${API}/goals`, { credentials: "include" }),
        fetch(`${API}/dashboard/goals-progress`, { credentials: "include" }),
        fetch(`${API}/categories`, { credentials: "include" }),
      ]);

      if (goalsRes.ok) setGoals(await goalsRes.json());
      if (progressRes.ok) setGoalsProgress(await progressRes.json());
      if (categoriesRes.ok) setCategories(await categoriesRes.json());
    } catch (error) {
      toast.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          category_id: formData.category_id,
          monthly_limit: parseFloat(formData.monthly_limit),
        }),
      });

      if (response.ok) {
        toast.success("Meta criada/atualizada com sucesso!");
        setIsAddDialogOpen(false);
        resetForm();
        fetchData();
      } else {
        toast.error("Erro ao criar meta");
      }
    } catch (error) {
      toast.error("Erro ao criar meta");
    }
  };

  const handleDelete = async (goalId) => {
    if (!window.confirm("Tem certeza que deseja excluir esta meta?")) return;

    try {
      const response = await fetch(`${API}/goals/${goalId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        toast.success("Meta excluída com sucesso!");
        fetchData();
      } else {
        toast.error("Erro ao excluir meta");
      }
    } catch (error) {
      toast.error("Erro ao excluir meta");
    }
  };

  const resetForm = () => {
    setFormData({
      category_id: "",
      monthly_limit: "",
    });
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value || 0);
  };

  const getAvailableCategories = () => {
    const goalsCategories = goals.map((g) => g.category_id);
    return categories.filter((c) => !goalsCategories.includes(c.category_id));
  };

  const getProgressStatus = (percentage) => {
    if (percentage >= 100) return { text: "Limite ultrapassado!", color: "text-destructive" };
    if (percentage >= 80) return { text: "Atenção! Quase no limite", color: "text-yellow-500" };
    if (percentage >= 50) return { text: "Moderado", color: "text-primary" };
    return { text: "Controlado", color: "text-green-500" };
  };

  return (
    <div data-testid="goals-page" className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Metas de Gastos</h1>
          <p className="text-muted-foreground">
            Defina limites mensais por categoria e receba alertas
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-goal-btn" disabled={getAvailableCategories().length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Nova Meta
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Meta de Gastos</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria</Label>
                <Select
                  value={formData.category_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, category_id: value })
                  }
                >
                  <SelectTrigger data-testid="goal-category-select">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {getAvailableCategories().map((cat) => (
                      <SelectItem key={cat.category_id} value={cat.category_id}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="monthly_limit">Limite Mensal (BRL)</Label>
                <Input
                  id="monthly_limit"
                  type="number"
                  step="0.01"
                  value={formData.monthly_limit}
                  onChange={(e) =>
                    setFormData({ ...formData, monthly_limit: e.target.value })
                  }
                  placeholder="Ex: 500.00"
                  data-testid="goal-limit-input"
                  required
                />
              </div>
              <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4 inline mr-2" />
                Você receberá alertas quando atingir 80% e 100% do limite
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  disabled={!formData.category_id || !formData.monthly_limit}
                  data-testid="submit-goal-btn"
                >
                  Criar Meta
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Info Card */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary/10 rounded-xl">
              <Target className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Como funcionam as metas?</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Defina um limite mensal para cada categoria. Quando seus gastos atingirem
                80% ou ultrapassarem o limite, você receberá um alerta no dashboard.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Goals Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-pulse text-muted-foreground">
            Carregando metas...
          </div>
        </div>
      ) : goalsProgress.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <Target className="h-12 w-12 mb-4 opacity-50" />
            <p>Nenhuma meta configurada</p>
            <p className="text-sm">Crie uma meta para começar a monitorar seus gastos</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="goals-grid">
          {goalsProgress.map((goal) => {
            const status = getProgressStatus(goal.percentage);
            return (
              <Card
                key={goal.goal_id}
                className={`hover:shadow-lg transition-shadow ${
                  goal.percentage >= 100 ? "border-destructive/50" : ""
                }`}
                data-testid={`goal-card-${goal.goal_id}`}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: goal.category_color }}
                      />
                      <CardTitle className="text-lg">{goal.category_name}</CardTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(goal.goal_id)}
                      className="text-muted-foreground hover:text-destructive"
                      data-testid={`delete-goal-${goal.goal_id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-baseline">
                    <span className="text-2xl font-bold font-mono">
                      {formatCurrency(goal.spent)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      de {formatCurrency(goal.monthly_limit)}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(goal.percentage, 100)}
                    className={`h-3 ${
                      goal.percentage >= 100
                        ? "[&>div]:bg-destructive"
                        : goal.percentage >= 80
                        ? "[&>div]:bg-yellow-500"
                        : ""
                    }`}
                  />
                  <div className="flex justify-between items-center text-sm">
                    <span className={status.color}>{status.text}</span>
                    <span className="font-mono">{goal.percentage.toFixed(0)}%</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Restante: {formatCurrency(Math.max(0, goal.monthly_limit - goal.spent))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Stats */}
      {goalsProgress.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Resumo das Metas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold">{goalsProgress.length}</p>
                <p className="text-sm text-muted-foreground">Metas ativas</p>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold text-green-500">
                  {goalsProgress.filter((g) => g.percentage < 50).length}
                </p>
                <p className="text-sm text-muted-foreground">Controladas</p>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold text-yellow-500">
                  {goalsProgress.filter((g) => g.percentage >= 80 && g.percentage < 100).length}
                </p>
                <p className="text-sm text-muted-foreground">Atenção</p>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold text-destructive">
                  {goalsProgress.filter((g) => g.percentage >= 100).length}
                </p>
                <p className="text-sm text-muted-foreground">Ultrapassadas</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
