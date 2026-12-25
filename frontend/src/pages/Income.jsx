import { useState, useMemo } from "react";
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
import { useData } from "../contexts/DataContext";
import { filterIncomes, sumIncomes } from "../lib/income";
import { Plus, MoreVertical, Pencil, Trash2, Search, X, TrendingUp } from "lucide-react";

const months = [
  { value: "01", label: "Janeiro" }, { value: "02", label: "Fevereiro" }, { value: "03", label: "Março" },
  { value: "04", label: "Abril" }, { value: "05", label: "Maio" }, { value: "06", label: "Junho" },
  { value: "07", label: "Julho" }, { value: "08", label: "Agosto" }, { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" }, { value: "11", label: "Novembro" }, { value: "12", label: "Dezembro" },
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());

export default function Income() {
  const {
    incomes, loading,
    addIncome, updateIncome, deleteIncome,
    selectedYear, setSelectedYear,
  } = useData();

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [incomeToDelete, setIncomeToDelete] = useState(null);
  const [selectedIncome, setSelectedIncome] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    source: '', value_brl: '',
  });

  const filteredIncomes = useMemo(
    () => filterIncomes(incomes, { year: selectedYear, month: filterMonth, searchTerm }),
    [incomes, selectedYear, filterMonth, searchTerm],
  );

  const totalYear = useMemo(() => sumIncomes(incomes, { year: selectedYear }), [incomes, selectedYear]);
  const totalFiltered = useMemo(
    () => filteredIncomes.reduce((total, income) => total + (income.value_brl || 0), 0),
    [filteredIncomes],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addIncome({
        date: formData.date,
        source: formData.source,
        value_brl: parseFloat(formData.value_brl) || 0,
      });
      toast.success('Receita adicionada!');
      setIsAddDialogOpen(false);
      resetForm();
    } catch { toast.error('Erro ao adicionar receita'); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedIncome) return;
    try {
      await updateIncome(selectedIncome.income_id, {
        date: formData.date,
        source: formData.source,
        value_brl: parseFloat(formData.value_brl) || 0,
      });
      toast.success('Receita atualizada!');
      setIsEditDialogOpen(false);
      resetForm();
    } catch { toast.error('Erro ao atualizar receita'); }
  };

  const handleDelete = async (incomeId) => {
    try {
      await deleteIncome(incomeId);
      toast.success('Receita excluída!');
      setIsDeleteDialogOpen(false);
      setIncomeToDelete(null);
    } catch { toast.error('Erro ao excluir receita'); }
  };

  const openEditDialog = (income) => {
    setSelectedIncome(income);
    setFormData({
      date: income.date,
      source: income.source || '',
      value_brl: (income.value_brl || 0).toString(),
    });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (income) => { setIncomeToDelete(income); setIsDeleteDialogOpen(true); };

  const resetForm = () => {
    setFormData({ date: new Date().toISOString().split('T')[0], source: '', value_brl: '' });
    setSelectedIncome(null);
  };

  const clearFilters = () => { setSearchTerm(''); setFilterMonth('all'); };

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const formatDate = (d) => { const [y, m, day] = d.split('-'); return `${day}/${m}/${y}`; };

  const incomeForm = (submitLabel) => (
    <>
      <div className="space-y-2">
        <Label>Data</Label>
        <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required />
      </div>
      <div className="space-y-2">
        <Label>Origem</Label>
        <Input value={formData.source} onChange={(e) => setFormData({ ...formData, source: e.target.value })} placeholder="Ex: Salário" required />
      </div>
      <div className="space-y-2">
        <Label>Valor (BRL)</Label>
        <Input type="number" step="0.01" min="0" value={formData.value_brl} onChange={(e) => setFormData({ ...formData, value_brl: e.target.value })} placeholder="0.00" required />
      </div>
      <DialogFooter><Button type="submit">{submitLabel}</Button></DialogFooter>
    </>
  );

  return (
    <div data-testid="income-page" className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Receitas</h1>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Nova Receita</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Adicionar Receita</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">{incomeForm('Adicionar')}</form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="hover:shadow-lg transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Receita em {selectedYear}</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold font-mono text-green-600 dark:text-green-400">{formatCurrency(totalYear)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {incomes.length} receita{incomes.length !== 1 ? 's' : ''} no ano
            {(searchTerm || filterMonth !== 'all') && <> • {formatCurrency(totalFiltered)} no filtro</>}
          </p>
        </CardContent>
      </Card>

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
            {(searchTerm || filterMonth !== 'all') && (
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
          ) : filteredIncomes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <p>Nenhuma receita encontrada</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="text-right">BRL</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIncomes.map((income) => (
                  <TableRow key={income.income_id}>
                    <TableCell className="font-mono text-sm">{formatDate(income.date)}</TableCell>
                    <TableCell className="font-medium">{income.source}</TableCell>
                    <TableCell className="text-right font-mono font-medium text-green-600 dark:text-green-400">
                      +{formatCurrency(income.value_brl)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(income)}>
                            <Pencil className="h-4 w-4 mr-2" />Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDeleteDialog(income)} className="text-destructive">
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
          <DialogHeader><DialogTitle>Editar Receita</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">{incomeForm('Salvar')}</form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir "{incomeToDelete?.source}"?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIncomeToDelete(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(incomeToDelete?.income_id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
