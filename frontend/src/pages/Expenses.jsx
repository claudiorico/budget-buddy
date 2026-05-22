import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "../lib/api";
import { useVault } from "../contexts/VaultContext";
import { encryptExpenseFields, decryptExpenses, decryptExpense } from "../lib/crypto";
import { parseCSVFile } from "../lib/csvParser";
import { Plus, Upload, MoreVertical, Pencil, Trash2, Search, X } from "lucide-react";

export default function Expenses() {
  const { dek, dekVersion } = useVault();
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());
  const [filterCategory, setFilterCategory] = useState("all");
  const [formData, setFormData] = useState({ date: new Date().toISOString().split("T")[0], description: "", value_usd: "", value_brl: "", category_id: "" });

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());
  const months = [
    { value: "01", label: "Janeiro" }, { value: "02", label: "Fevereiro" }, { value: "03", label: "Março" },
    { value: "04", label: "Abril" }, { value: "05", label: "Maio" }, { value: "06", label: "Junho" },
    { value: "07", label: "Julho" }, { value: "08", label: "Agosto" }, { value: "09", label: "Setembro" },
    { value: "10", label: "Outubro" }, { value: "11", label: "Novembro" }, { value: "12", label: "Dezembro" },
  ];

  const fetchData = useCallback(async () => {
    if (!dek) return;
    setLoading(true);
    try {
      let url = `/expenses?year=${filterYear}`;
      if (filterMonth && filterMonth !== "all") url += `&month=${filterMonth}`;
      if (filterCategory && filterCategory !== "all") url += `&category_id=${filterCategory}`;
      const [expensesRes, categoriesRes] = await Promise.all([apiGet(url), apiGet("/categories")]);
      if (expensesRes.ok) {
        const raw = await expensesRes.json();
        setExpenses(await decryptExpenses(dek, raw));
      }
      if (categoriesRes.ok) setCategories(await categoriesRes.json());
    } catch (error) { toast.error("Erro ao carregar dados"); }
    finally { setLoading(false); }
  }, [filterYear, filterMonth, filterCategory, dekVersion]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const encFields = await encryptExpenseFields(dek, {
        description: formData.description,
        value_usd: parseFloat(formData.value_usd) || 0,
        value_brl: parseFloat(formData.value_brl) || 0,
      });
      const payload = { date: formData.date, category_id: formData.category_id || null, ...encFields };
      const response = await apiPost("/expenses", payload);
      if (response.ok) {
        const raw = await response.json();
        const decrypted = await decryptExpense(dek, raw);
        setExpenses(prev => [decrypted, ...prev]);
        toast.success("Gasto adicionado!");
        setIsAddDialogOpen(false);
        resetForm();
      } else { toast.error("Erro ao adicionar gasto"); }
    } catch (error) { toast.error("Erro ao adicionar gasto"); }
  };

  const handleQuickCategoryChange = async (expenseId, newCategoryId) => {
    try {
      const response = await apiPut(`/expenses/${expenseId}`, { category_id: newCategoryId === "none" ? null : newCategoryId });
      if (response.ok) {
        setExpenses(expenses.map(exp => exp.expense_id === expenseId ? { ...exp, category_id: newCategoryId === "none" ? null : newCategoryId } : exp));
        toast.success("Categoria atualizada!");
      } else { toast.error("Erro ao atualizar categoria"); }
    } catch (error) { toast.error("Erro ao atualizar categoria"); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedExpense) return;
    try {
      const encFields = await encryptExpenseFields(dek, {
        description: formData.description,
        value_usd: parseFloat(formData.value_usd) || 0,
        value_brl: parseFloat(formData.value_brl) || 0,
      });
      const payload = { date: formData.date, category_id: formData.category_id || null, ...encFields };
      const response = await apiPut(`/expenses/${selectedExpense.expense_id}`, payload);
      if (response.ok) {
        const raw = await response.json();
        const decrypted = await decryptExpense(dek, raw);
        setExpenses(prev => prev.map(e => e.expense_id === decrypted.expense_id ? decrypted : e));
        toast.success("Gasto atualizado!");
        setIsEditDialogOpen(false);
        resetForm();
      } else { toast.error("Erro ao atualizar gasto"); }
    } catch (error) { toast.error("Erro ao atualizar gasto"); }
  };

  const handleDelete = async (expenseId) => {
    try {
      const response = await apiDelete(`/expenses/${expenseId}`);
      if (response.ok) {
        toast.success("Gasto excluído!");
        setExpenses(expenses.filter(e => e.expense_id !== expenseId));
        setIsDeleteDialogOpen(false);
        setExpenseToDelete(null);
      } else { toast.error("Erro ao excluir gasto"); }
    } catch (error) { toast.error("Erro ao excluir gasto"); }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    const file = e.target.elements.csvFile.files[0];
    if (!file) return;
    setImportLoading(true);
    try {
      const { rows, skipped, errors } = await parseCSVFile(file);
      let imported = 0;
      for (const row of rows) {
        const encFields = await encryptExpenseFields(dek, {
          description: row.description,
          value_usd: row.value_usd,
          value_brl: row.value_brl,
        });
        const res = await apiPost("/expenses", { date: row.date, category_id: null, ...encFields });
        if (res.ok) imported++;
      }
      toast.success(`${imported} gastos importados!`);
      if (skipped > 0) toast.info(`${skipped} linhas ignoradas`);
      if (errors.length > 0) toast.warning(`${errors.length} erros encontrados`);
      setIsImportDialogOpen(false);
      fetchData();
    } catch (error) { toast.error("Erro ao importar CSV"); }
    finally { setImportLoading(false); }
  };

  const openEditDialog = (expense) => {
    setSelectedExpense(expense);
    setFormData({ date: expense.date, description: expense.description || "", value_usd: (expense.value_usd || 0).toString(), value_brl: (expense.value_brl || 0).toString(), category_id: expense.category_id || "" });
    setIsEditDialogOpen(true);
  };
  const openDeleteDialog = (expense) => { setExpenseToDelete(expense); setIsDeleteDialogOpen(true); };
  const resetForm = () => { setFormData({ date: new Date().toISOString().split("T")[0], description: "", value_usd: "", value_brl: "", category_id: "" }); setSelectedExpense(null); };
  const getCategoryName = (categoryId) => categories.find((c) => c.category_id === categoryId)?.name || "Sem categoria";
  const getCategoryColor = (categoryId) => categories.find((c) => c.category_id === categoryId)?.color || "#64748B";
  const formatCurrency = (value) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
  const formatDate = (dateStr) => { const [year, month, day] = dateStr.split("-"); return `${day}/${month}/${year}`; };
  const filteredExpenses = expenses.filter((expense) => (expense.description || "").toLowerCase().includes(searchTerm.toLowerCase()));
  const clearFilters = () => { setSearchTerm(""); setFilterMonth("all"); setFilterYear(new Date().getFullYear().toString()); setFilterCategory("all"); };

  return (
    <div data-testid="expenses-page" className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Gastos</h1>
        <div className="flex gap-2">
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild><Button variant="outline"><Upload className="h-4 w-4 mr-2" />Importar CSV</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Importar Extrato CSV</DialogTitle></DialogHeader>
              <form onSubmit={handleImport} className="space-y-4">
                <div className="space-y-2"><Label>Arquivo CSV</Label><Input type="file" name="csvFile" accept=".csv" /><p className="text-xs text-muted-foreground">Colunas: Data;Descricao;ValorDolar;ValorReal</p></div>
                <DialogFooter><Button type="submit" disabled={importLoading}>{importLoading ? "Importando..." : "Importar"}</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Novo Gasto</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Adicionar Gasto</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Data</Label><Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required /></div>
                  <div className="space-y-2"><Label>Categoria</Label>
                    <Select value={formData.category_id || "none"} onValueChange={(value) => setFormData({ ...formData, category_id: value === "none" ? "" : value })}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>{categories.map((cat) => (<SelectItem key={cat.category_id} value={cat.category_id}><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}</div></SelectItem>))}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2"><Label>Descrição</Label><Input value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Ex: Supermercado" required /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Valor (USD)</Label><Input type="number" step="0.01" value={formData.value_usd} onChange={(e) => setFormData({ ...formData, value_usd: e.target.value })} placeholder="0.00" required /></div>
                  <div className="space-y-2"><Label>Valor (BRL)</Label><Input type="number" step="0.01" value={formData.value_brl} onChange={(e) => setFormData({ ...formData, value_brl: e.target.value })} placeholder="0.00" required /></div>
                </div>
                <DialogFooter><Button type="submit">Adicionar</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]"><div className="relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" /></div></div>
            <Select value={filterYear} onValueChange={setFilterYear}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent>{years.map((year) => (<SelectItem key={year} value={year}>{year}</SelectItem>))}</SelectContent></Select>
            <Select value={filterMonth} onValueChange={setFilterMonth}><SelectTrigger className="w-40"><SelectValue placeholder="Todos os meses" /></SelectTrigger><SelectContent><SelectItem value="all">Todos os meses</SelectItem>{months.map((m) => (<SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>))}</SelectContent></Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}><SelectTrigger className="w-40"><SelectValue placeholder="Todas categorias" /></SelectTrigger><SelectContent><SelectItem value="all">Todas categorias</SelectItem>{categories.map((cat) => (<SelectItem key={cat.category_id} value={cat.category_id}>{cat.name}</SelectItem>))}</SelectContent></Select>
            {(searchTerm || filterMonth !== "all" || filterCategory !== "all") && (<Button variant="ghost" size="icon" onClick={clearFilters}><X className="h-4 w-4" /></Button>)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (<div className="flex items-center justify-center h-48"><div className="animate-pulse text-muted-foreground">Carregando...</div></div>)
          : filteredExpenses.length === 0 ? (<div className="flex flex-col items-center justify-center h-48 text-muted-foreground"><p>Nenhum gasto encontrado</p></div>)
          : (
            <Table>
              <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Descrição</TableHead><TableHead>Categoria</TableHead><TableHead className="text-right">USD</TableHead><TableHead className="text-right">BRL</TableHead><TableHead className="w-10"></TableHead></TableRow></TableHeader>
              <TableBody>
                {filteredExpenses.map((expense) => (
                  <TableRow key={expense.expense_id}>
                    <TableCell className="font-mono text-sm">{formatDate(expense.date)}</TableCell>
                    <TableCell className="font-medium">{expense.description}</TableCell>
                    <TableCell>
                      <Select value={expense.category_id || "none"} onValueChange={(value) => handleQuickCategoryChange(expense.expense_id, value)}>
                        <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: getCategoryColor(expense.category_id) }} /><span className="truncate">{getCategoryName(expense.category_id)}</span></div></SelectValue></SelectTrigger>
                        <SelectContent><SelectItem value="none"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-gray-400" />Sem categoria</div></SelectItem>{categories.map((cat) => (<SelectItem key={cat.category_id} value={cat.category_id}><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}</div></SelectItem>))}</SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right font-mono">${(expense.value_usd || 0).toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono font-medium">{formatCurrency(expense.value_brl)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(expense)}><Pencil className="h-4 w-4 mr-2" />Editar</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDeleteDialog(expense)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" />Excluir</DropdownMenuItem>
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

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Gasto</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Data</Label><Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required /></div>
              <div className="space-y-2"><Label>Categoria</Label>
                <Select value={formData.category_id || "none"} onValueChange={(value) => setFormData({ ...formData, category_id: value === "none" ? "" : value })}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent><SelectItem value="none">Sem categoria</SelectItem>{categories.map((cat) => (<SelectItem key={cat.category_id} value={cat.category_id}><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}</div></SelectItem>))}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2"><Label>Descrição</Label><Input value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Valor (USD)</Label><Input type="number" step="0.01" value={formData.value_usd} onChange={(e) => setFormData({ ...formData, value_usd: e.target.value })} required /></div>
              <div className="space-y-2"><Label>Valor (BRL)</Label><Input type="number" step="0.01" value={formData.value_brl} onChange={(e) => setFormData({ ...formData, value_brl: e.target.value })} required /></div>
            </div>
            <DialogFooter><Button type="submit">Salvar</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle><AlertDialogDescription>Tem certeza que deseja excluir "{expenseToDelete?.description}"?</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExpenseToDelete(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(expenseToDelete?.expense_id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
