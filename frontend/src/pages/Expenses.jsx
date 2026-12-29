import { useState, useMemo } from "react";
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
import { useData } from "../contexts/DataContext";
import { parsePDFFile } from "../lib/pdfParser";
import { parseStatementCSVFile, planStatementImport } from "../lib/statementCsv";
import { buildCategoryIndex, suggestCategoryId } from "../lib/categorize";
import { Plus, Upload, MoreVertical, Pencil, Trash2, Search, X } from "lucide-react";

const months = [
  { value: "01", label: "Janeiro" }, { value: "02", label: "Fevereiro" }, { value: "03", label: "Março" },
  { value: "04", label: "Abril" }, { value: "05", label: "Maio" }, { value: "06", label: "Junho" },
  { value: "07", label: "Julho" }, { value: "08", label: "Agosto" }, { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" }, { value: "11", label: "Novembro" }, { value: "12", label: "Dezembro" },
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());

export default function Expenses() {
  const {
    expenses, incomes, categories, loading,
    addExpense, addExpensesBatch, addIncomesBatch, updateExpense, updateExpenseCat, deleteExpense,
    selectedYear, setSelectedYear,
  } = useData();

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isStatementDialogOpen, setIsStatementDialogOpen] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '', value_usd: '', value_brl: '', category_id: '',
  });

  // Client-side filtering (data already in memory)
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (searchTerm && !(e.description || '').toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (filterMonth !== 'all' && !e.date.startsWith(`${selectedYear}-${filterMonth}`)) return false;
      if (filterCategory !== 'all' && e.category_id !== filterCategory) return false;
      return true;
    });
  }, [expenses, searchTerm, filterMonth, filterCategory, selectedYear]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addExpense({
        date: formData.date,
        description: formData.description,
        value_usd: parseFloat(formData.value_usd) || 0,
        value_brl: parseFloat(formData.value_brl) || 0,
        category_id: formData.category_id || null,
      });
      toast.success('Gasto adicionado!');
      setIsAddDialogOpen(false);
      resetForm();
    } catch { toast.error('Erro ao adicionar gasto'); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedExpense) return;
    try {
      await updateExpense(selectedExpense.expense_id, {
        date: formData.date,
        description: formData.description,
        value_usd: parseFloat(formData.value_usd) || 0,
        value_brl: parseFloat(formData.value_brl) || 0,
        category_id: formData.category_id || null,
      });
      toast.success('Gasto atualizado!');
      setIsEditDialogOpen(false);
      resetForm();
    } catch { toast.error('Erro ao atualizar gasto'); }
  };

  const handleQuickCategoryChange = async (expenseId, newCategoryId) => {
    try {
      await updateExpenseCat(expenseId, newCategoryId === 'none' ? null : newCategoryId);
      toast.success('Categoria atualizada!');
    } catch { toast.error('Erro ao atualizar categoria'); }
  };

  const handleDelete = async (expenseId) => {
    try {
      await deleteExpense(expenseId);
      toast.success('Gasto excluído!');
      setIsDeleteDialogOpen(false);
      setExpenseToDelete(null);
    } catch { toast.error('Erro ao excluir gasto'); }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    const file = e.target.elements.pdfFile.files[0];
    if (!file) return;
    setImportLoading(true);
    try {
      const { rows, skipped, errors } = await parsePDFFile(file);
      // Aprende do histórico: linha com descrição parecida com a de um gasto
      // já categorizado herda a categoria; descrição nova entra sem categoria.
      const categoryIndex = buildCategoryIndex(expenses);
      const categorizedRows = rows.map((row) => ({
        date: row.date, description: row.description, value_usd: row.value_usd, value_brl: row.value_brl,
        category_id: suggestCategoryId(row.description, categoryIndex),
      }));
      const categorized = categorizedRows.filter((row) => row.category_id).length;
      // One batch = one Drive write per year, with duplicate rows skipped.
      const { imported, duplicates } = await addExpensesBatch(categorizedRows);
      toast.success(`${imported} gastos importados!`);
      if (categorized > 0) toast.info(`${categorized} categorizados pelo histórico`);
      if (duplicates > 0) toast.info(`${duplicates} já existiam e foram pulados`);
      if (skipped > 0) toast.info(`${skipped} linhas ignoradas`);
      if (errors.length > 0) toast.warning(`${errors.length} erros encontrados`);
      setIsImportDialogOpen(false);
    } catch (error) { toast.error(error.message || 'Erro ao importar PDF'); }
    finally { setImportLoading(false); }
  };

  // Extrato de conta corrente (CSV Santander): entradas viram Receitas,
  // saídas viram Gastos categorizados pelo histórico. Pagamento de fatura
  // do cartão e transferência para o próprio titular são ignorados (e
  // contados no resumo) para não duplicar o import da fatura em PDF nem
  // inflar receita/gasto com dinheiro mudando de conta.
  const handleImportStatement = async (e) => {
    e.preventDefault();
    const file = e.target.elements.csvFile.files[0];
    if (!file) return;
    setImportLoading(true);
    try {
      const { incomes: statementIncomes, expenses: statementExpenses, ignored, errors } =
        await parseStatementCSVFile(file);
      const categoryIndex = buildCategoryIndex(expenses);
      const categorizedExpenses = statementExpenses.map((row) => ({
        ...row,
        category_id: suggestCategoryId(row.description, categoryIndex),
      }));
      const categorized = categorizedExpenses.filter((row) => row.category_id).length;
      const plan = planStatementImport(
        { incomes: statementIncomes, expenses: categorizedExpenses }, expenses, incomes,
      );
      const expensesResult = await addExpensesBatch(plan.newExpenses);
      const incomesResult = await addIncomesBatch(plan.newIncomes);
      const duplicates = plan.duplicates + expensesResult.duplicates + incomesResult.duplicates;
      toast.success(`${incomesResult.imported} receitas e ${expensesResult.imported} gastos importados!`);
      if (categorized > 0) toast.info(`${categorized} gastos categorizados pelo histórico`);
      if (duplicates > 0) toast.info(`${duplicates} já existiam e foram pulados`);
      if (ignored.cardBill > 0) toast.info(`${ignored.cardBill} pagamento(s) de fatura do cartão ignorado(s)`);
      if (ignored.ownTransfer > 0) toast.info(`${ignored.ownTransfer} transferência(s) para você mesmo ignorada(s)`);
      if (ignored.zeroValue > 0) toast.info(`${ignored.zeroValue} lançamento(s) de valor zero ignorado(s)`);
      if (errors.length > 0) toast.warning(`${errors.length} linhas com erro foram puladas`);
      setIsStatementDialogOpen(false);
    } catch (error) { toast.error(error.message || 'Erro ao importar extrato CSV'); }
    finally { setImportLoading(false); }
  };

  const openEditDialog = (expense) => {
    setSelectedExpense(expense);
    setFormData({
      date: expense.date,
      description: expense.description || '',
      value_usd: (expense.value_usd || 0).toString(),
      value_brl: (expense.value_brl || 0).toString(),
      category_id: expense.category_id || '',
    });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (expense) => { setExpenseToDelete(expense); setIsDeleteDialogOpen(true); };

  const resetForm = () => {
    setFormData({ date: new Date().toISOString().split('T')[0], description: '', value_usd: '', value_brl: '', category_id: '' });
    setSelectedExpense(null);
  };

  const clearFilters = () => { setSearchTerm(''); setFilterMonth('all'); setFilterCategory('all'); };

  const getCategoryName = (id) => categories.find((c) => c.category_id === id)?.name || 'Sem categoria';
  const getCategoryColor = (id) => categories.find((c) => c.category_id === id)?.color || '#64748B';
  const getCategoryIcon = (id) => categories.find((c) => c.category_id === id)?.icon || '';

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const formatDate = (d) => { const [y, m, day] = d.split('-'); return `${day}/${m}/${y}`; };

  return (
    <div data-testid="expenses-page" className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Gastos</h1>
        <div className="flex gap-2">
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><Upload className="h-4 w-4 mr-2" />Importar PDF</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Importar Extrato PDF</DialogTitle></DialogHeader>
              <form onSubmit={handleImport} className="space-y-4">
                <div className="space-y-2">
                  <Label>Arquivo PDF</Label>
                  <Input type="file" name="pdfFile" accept="application/pdf,.pdf" />
                  <p className="text-xs text-muted-foreground">Use um PDF de extrato com texto selecionável. Os gastos serão extraídos localmente.</p>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={importLoading}>{importLoading ? 'Importando...' : 'Importar'}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isStatementDialogOpen} onOpenChange={setIsStatementDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><Upload className="h-4 w-4 mr-2" />Importar extrato CSV</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Importar Extrato CSV (Santander)</DialogTitle></DialogHeader>
              <form onSubmit={handleImportStatement} className="space-y-4">
                <div className="space-y-2">
                  <Label>Arquivo CSV do extrato</Label>
                  <Input type="file" name="csvFile" accept=".csv,text/csv" />
                  <p className="text-xs text-muted-foreground">
                    Entradas viram Receitas e saídas viram Gastos. O pagamento da fatura do cartão
                    é ignorado (os gastos do cartão entram pelo PDF da fatura) e transferências
                    para você mesmo também. Reimportar o mesmo extrato não duplica.
                  </p>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={importLoading}>{importLoading ? 'Importando...' : 'Importar'}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Novo Gasto</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Adicionar Gasto</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Data</Label>
                    <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Categoria</Label>
                    <Select value={formData.category_id || 'none'} onValueChange={(v) => setFormData({ ...formData, category_id: v === 'none' ? '' : v })}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sem categoria</SelectItem>
                        {categories.map((cat) => (
                          <SelectItem key={cat.category_id} value={cat.category_id}>
                            <div className="flex items-center gap-2">
                              <span>{cat.icon}</span>
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                              {cat.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Input value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Ex: Supermercado" required />
                </div>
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

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
              </div>
            </div>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filterMonth} onValueChange={setFilterMonth}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Todos os meses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os meses</SelectItem>
                {months.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Todas categorias" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.category_id} value={cat.category_id}>
                    <div className="flex items-center gap-2"><span>{cat.icon}</span>{cat.name}</div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(searchTerm || filterMonth !== 'all' || filterCategory !== 'all') && (
              <Button variant="ghost" size="icon" onClick={clearFilters}><X className="h-4 w-4" /></Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <div className="animate-pulse text-muted-foreground">Carregando...</div>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <p>Nenhum gasto encontrado</p>
            </div>
          ) : (
            <Table>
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
                  <TableRow key={expense.expense_id}>
                    <TableCell className="font-mono text-sm">{formatDate(expense.date)}</TableCell>
                    <TableCell className="font-medium">{expense.description}</TableCell>
                    <TableCell>
                      <Select
                        value={expense.category_id || 'none'}
                        onValueChange={(v) => handleQuickCategoryChange(expense.expense_id, v)}
                      >
                        <SelectTrigger className="w-[170px] h-8 text-xs">
                          <SelectValue>
                            <div className="flex items-center gap-2">
                              <span>{getCategoryIcon(expense.category_id)}</span>
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: getCategoryColor(expense.category_id) }} />
                              <span className="truncate">{getCategoryName(expense.category_id)}</span>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-gray-400" />Sem categoria</div>
                          </SelectItem>
                          {categories.map((cat) => (
                            <SelectItem key={cat.category_id} value={cat.category_id}>
                              <div className="flex items-center gap-2"><span>{cat.icon}</span><div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}</div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right font-mono">${(expense.value_usd || 0).toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono font-medium">{formatCurrency(expense.value_brl)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(expense)}>
                            <Pencil className="h-4 w-4 mr-2" />Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDeleteDialog(expense)} className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />Excluir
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

      {/* Edit dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Gasto</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Data</Label><Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required /></div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={formData.category_id || 'none'} onValueChange={(v) => setFormData({ ...formData, category_id: v === 'none' ? '' : v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.category_id} value={cat.category_id}>
                        <div className="flex items-center gap-2"><span>{cat.icon}</span><div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}</div>
                      </SelectItem>
                    ))}
                  </SelectContent>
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

      {/* Delete confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir "{expenseToDelete?.description}"?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExpenseToDelete(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(expenseToDelete?.expense_id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
