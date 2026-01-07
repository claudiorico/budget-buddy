import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { toast } from "sonner";
import { Plus, Upload, MoreVertical, Pencil, Trash2, Filter, Search, X } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Expenses({ user }) {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());
  const [filterCategory, setFilterCategory] = useState("all");

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split("T")[0],
    description: "",
    value_usd: "",
    value_brl: "",
    category_id: "",
  });

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());
  const months = [
    { value: "01", label: "Janeiro" },
    { value: "02", label: "Fevereiro" },
    { value: "03", label: "Março" },
    { value: "04", label: "Abril" },
    { value: "05", label: "Maio" },
    { value: "06", label: "Junho" },
    { value: "07", label: "Julho" },
    { value: "08", label: "Agosto" },
    { value: "09", label: "Setembro" },
    { value: "10", label: "Outubro" },
    { value: "11", label: "Novembro" },
    { value: "12", label: "Dezembro" },
  ];

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API}/expenses?year=${filterYear}`;
      if (filterMonth && filterMonth !== "all") url += `&month=${filterMonth}`;
      if (filterCategory && filterCategory !== "all") url += `&category_id=${filterCategory}`;

      const [expensesRes, categoriesRes] = await Promise.all([
        fetch(url, { credentials: "include" }),
        fetch(`${API}/categories`, { credentials: "include" }),
      ]);

      if (expensesRes.ok) setExpenses(await expensesRes.json());
      if (categoriesRes.ok) setCategories(await categoriesRes.json());
    } catch (error) {
      toast.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  }, [filterYear, filterMonth, filterCategory]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...formData,
          value_usd: parseFloat(formData.value_usd) || 0,
          value_brl: parseFloat(formData.value_brl) || 0,
          category_id: formData.category_id || null,
        }),
      });

      if (response.ok) {
        toast.success("Gasto adicionado com sucesso!");
        setIsAddDialogOpen(false);
        resetForm();
        fetchData();
      } else {
        toast.error("Erro ao adicionar gasto");
      }
    } catch (error) {
      toast.error("Erro ao adicionar gasto");
    }
  };

  const handleQuickCategoryChange = async (expenseId, newCategoryId) => {
    try {
      const response = await fetch(`${API}/expenses/${expenseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          category_id: newCategoryId === "none" ? null : newCategoryId,
        }),
      });

      if (response.ok) {
        // Update local state without refetching
        setExpenses(expenses.map(exp => 
          exp.expense_id === expenseId 
            ? { ...exp, category_id: newCategoryId === "none" ? null : newCategoryId }
            : exp
        ));
        toast.success("Categoria atualizada!");
      } else {
        toast.error("Erro ao atualizar categoria");
      }
    } catch (error) {
      toast.error("Erro ao atualizar categoria");
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedExpense) return;

    try {
      const response = await fetch(`${API}/expenses/${selectedExpense.expense_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...formData,
          value_usd: parseFloat(formData.value_usd) || 0,
          value_brl: parseFloat(formData.value_brl) || 0,
          category_id: formData.category_id || null,
        }),
      });

      if (response.ok) {
        toast.success("Gasto atualizado com sucesso!");
        setIsEditDialogOpen(false);
        resetForm();
        fetchData();
      } else {
        toast.error("Erro ao atualizar gasto");
      }
    } catch (error) {
      toast.error("Erro ao atualizar gasto");
    }
  };

  const handleDelete = async (expenseId) => {
    try {
      const response = await fetch(`${API}/expenses/${expenseId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        toast.success("Gasto excluído com sucesso!");
        setExpenses(expenses.filter(e => e.expense_id !== expenseId));
        setIsDeleteDialogOpen(false);
        setExpenseToDelete(null);
      } else {
        toast.error("Erro ao excluir gasto");
      }
    } catch (error) {
      toast.error("Erro ao excluir gasto");
    }
  };

  const openDeleteDialog = (expense) => {
    setExpenseToDelete(expense);
    setIsDeleteDialogOpen(true);
  };

  const handleImport = async (e) => {
    e.preventDefault();
    const file = e.target.elements.csvFile.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API}/expenses/import`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const result = await response.json();

      if (response.ok) {
        toast.success(`${result.imported} gastos importados com sucesso!`);
        if (result.errors.length > 0) {
          toast.warning(`${result.total_errors} erros encontrados`);
        }
        setIsImportDialogOpen(false);
        fetchData();
      } else {
        toast.error(result.detail || "Erro ao importar arquivo");
      }
    } catch (error) {
      toast.error("Erro ao importar arquivo");
    }
  };

  const openEditDialog = (expense) => {
    setSelectedExpense(expense);
    setFormData({
      date: expense.date,
      description: expense.description,
      value_usd: expense.value_usd.toString(),
      value_brl: expense.value_brl.toString(),
      category_id: expense.category_id || "",
    });
    setIsEditDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      date: new Date().toISOString().split("T")[0],
      description: "",
      value_usd: "",
      value_brl: "",
      category_id: "",
    });
    setSelectedExpense(null);
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find((c) => c.category_id === categoryId);
    return category?.name || "Sem categoria";
  };

  const getCategoryColor = (categoryId) => {
    const category = categories.find((c) => c.category_id === categoryId);
    return category?.color || "#64748B";
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value || 0);
  };

  const formatDate = (dateStr) => {
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}/${year}`;
  };

  const filteredExpenses = expenses.filter((expense) =>
    expense.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const clearFilters = () => {
    setSearchTerm("");
    setFilterMonth("all");
    setFilterYear(new Date().getFullYear().toString());
    setFilterCategory("all");
  };

  return (
    <div data-testid="expenses-page" className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Gastos</h1>
        <div className="flex gap-2">
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="import-csv-btn">
                <Upload className="h-4 w-4 mr-2" />
                Importar CSV
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Importar Extrato CSV</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleImport} className="space-y-4">
                <div className="space-y-2">
                  <Label>Arquivo CSV</Label>
                  <Input
                    type="file"
                    name="csvFile"
                    accept=".csv"
                    data-testid="csv-file-input"
                  />
                  <p className="text-xs text-muted-foreground">
                    Colunas esperadas: data, descrição, valor dolar, valor real
                  </p>
                </div>
                <DialogFooter>
                  <Button type="submit" data-testid="submit-import-btn">
                    Importar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-expense-btn">
                <Plus className="h-4 w-4 mr-2" />
                Novo Gasto
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar Gasto</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="date">Data</Label>
                    <Input
                      id="date"
                      type="date"
                      value={formData.date}
                      onChange={(e) =>
                        setFormData({ ...formData, date: e.target.value })
                      }
                      data-testid="expense-date-input"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Categoria</Label>
                    <Select
                      value={formData.category_id || "none"}
                      onValueChange={(value) =>
                        setFormData({ ...formData, category_id: value === "none" ? "" : value })
                      }
                    >
                      <SelectTrigger data-testid="expense-category-select">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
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
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Descrição</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder="Ex: Supermercado"
                    data-testid="expense-description-input"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="value_usd">Valor (USD)</Label>
                    <Input
                      id="value_usd"
                      type="number"
                      step="0.01"
                      value={formData.value_usd}
                      onChange={(e) =>
                        setFormData({ ...formData, value_usd: e.target.value })
                      }
                      placeholder="0.00"
                      data-testid="expense-usd-input"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="value_brl">Valor (BRL)</Label>
                    <Input
                      id="value_brl"
                      type="number"
                      step="0.01"
                      value={formData.value_brl}
                      onChange={(e) =>
                        setFormData({ ...formData, value_brl: e.target.value })
                      }
                      placeholder="0.00"
                      data-testid="expense-brl-input"
                      required
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" data-testid="submit-expense-btn">
                    Adicionar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por descrição..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="search-input"
                />
              </div>
            </div>
            <Select value={filterYear} onValueChange={setFilterYear}>
              <SelectTrigger className="w-32" data-testid="filter-year">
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
            <Select value={filterMonth} onValueChange={setFilterMonth}>
              <SelectTrigger className="w-40" data-testid="filter-month">
                <SelectValue placeholder="Todos os meses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os meses</SelectItem>
                {months.map((month) => (
                  <SelectItem key={month.value} value={month.value}>
                    {month.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-40" data-testid="filter-category">
                <SelectValue placeholder="Todas categorias" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.category_id} value={cat.category_id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(searchTerm || filterMonth !== "all" || filterCategory !== "all") && (
              <Button variant="ghost" size="icon" onClick={clearFilters}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <div className="animate-pulse text-muted-foreground">
                Carregando gastos...
              </div>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <p>Nenhum gasto encontrado</p>
              <p className="text-sm">Adicione um novo gasto ou importe um CSV</p>
            </div>
          ) : (
            <Table data-testid="expenses-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">USD</TableHead>
                  <TableHead className="text-right">BRL</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.map((expense) => (
                  <TableRow key={expense.expense_id} data-testid={`expense-row-${expense.expense_id}`}>
                    <TableCell className="font-mono text-sm">
                      {formatDate(expense.date)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {expense.description}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={expense.category_id || "none"}
                        onValueChange={(value) => handleQuickCategoryChange(expense.expense_id, value)}
                      >
                        <SelectTrigger className="w-[160px] h-8 text-xs" data-testid={`category-select-${expense.expense_id}`}>
                          <SelectValue>
                            <div className="flex items-center gap-2">
                              <div
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{
                                  backgroundColor: getCategoryColor(expense.category_id),
                                }}
                              />
                              <span className="truncate">
                                {getCategoryName(expense.category_id)}
                              </span>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-gray-400" />
                              Sem categoria
                            </div>
                          </SelectItem>
                          {categories.map((cat) => (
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
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ${expense.value_usd.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium">
                      {formatCurrency(expense.value_brl)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            data-testid={`expense-actions-${expense.expense_id}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(expense)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openDeleteDialog(expense)}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Gasto</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-date">Data</Label>
                <Input
                  id="edit-date"
                  type="date"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                  data-testid="edit-expense-date-input"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-category">Categoria</Label>
                <Select
                  value={formData.category_id || "none"}
                  onValueChange={(value) =>
                    setFormData({ ...formData, category_id: value === "none" ? "" : value })
                  }
                >
                  <SelectTrigger data-testid="edit-expense-category-select">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {categories.map((cat) => (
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
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrição</Label>
              <Input
                id="edit-description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                data-testid="edit-expense-description-input"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-value_usd">Valor (USD)</Label>
                <Input
                  id="edit-value_usd"
                  type="number"
                  step="0.01"
                  value={formData.value_usd}
                  onChange={(e) =>
                    setFormData({ ...formData, value_usd: e.target.value })
                  }
                  data-testid="edit-expense-usd-input"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-value_brl">Valor (BRL)</Label>
                <Input
                  id="edit-value_brl"
                  type="number"
                  step="0.01"
                  value={formData.value_brl}
                  onChange={(e) =>
                    setFormData({ ...formData, value_brl: e.target.value })
                  }
                  data-testid="edit-expense-brl-input"
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" data-testid="update-expense-btn">
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o gasto "{expenseToDelete?.description}"?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExpenseToDelete(null)}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleDelete(expenseToDelete?.expense_id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="confirm-delete-btn"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
