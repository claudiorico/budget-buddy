import { useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { toast } from "sonner";
import { useData } from "../contexts/DataContext";
import { Plus, Trash2 } from "lucide-react";

const EMOJI_OPTIONS = [
  { value: '🍽️', label: 'Alimentação' },
  { value: '🚗', label: 'Transporte' },
  { value: '💊', label: 'Saúde' },
  { value: '🎬', label: 'Lazer' },
  { value: '🏠', label: 'Moradia' },
  { value: '👕', label: 'Vestuário' },
  { value: '📚', label: 'Educação' },
  { value: '📦', label: 'Outros' },
  { value: '✈️', label: 'Viagem' },
  { value: '🛒', label: 'Compras' },
  { value: '💰', label: 'Finanças' },
  { value: '🎁', label: 'Presente' },
  { value: '🐾', label: 'Pet' },
  { value: '🏋️', label: 'Academia' },
  { value: '📱', label: 'Tecnologia' },
];

const COLOR_PRESETS = [
  '#F97316', '#3B82F6', '#22C55E', '#A855F7',
  '#EF4444', '#EC4899', '#F59E0B', '#6B7280',
  '#14B8A6', '#06B6D4', '#8B5CF6', '#64748B',
];

const DEFAULT_CATEGORY_IDS = [
  'cat-alimentacao', 'cat-transporte', 'cat-saude', 'cat-lazer',
  'cat-moradia', 'cat-vestuario', 'cat-educacao', 'cat-outros',
];

export default function Categories() {
  const { categories, addCategory, deleteCategory, loading } = useData();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', color: '#F97316', icon: '📦' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    try {
      await addCategory({ name: formData.name.trim(), color: formData.color, icon: formData.icon });
      toast.success('Categoria criada!');
      setIsAddDialogOpen(false);
      setFormData({ name: '', color: '#F97316', icon: '📦' });
    } catch {
      toast.error('Erro ao criar categoria');
    }
  };

  const handleDelete = async (categoryId) => {
    if (!window.confirm('Excluir esta categoria?')) return;
    try {
      await deleteCategory(categoryId);
      toast.success('Categoria excluída!');
    } catch {
      toast.error('Erro ao excluir categoria');
    }
  };

  const isDefault = (cat) => DEFAULT_CATEGORY_IDS.includes(cat.category_id);

  return (
    <div data-testid="categories-page" className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Categorias</h1>
          <p className="text-muted-foreground">Gerencie as categorias dos gastos</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Nova Categoria</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Criar Categoria</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Restaurantes"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Cor</Label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full transition-transform hover:scale-110 ${formData.color === color ? 'ring-2 ring-offset-2 ring-primary' : ''}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, color })}
                    />
                  ))}
                </div>
                <Input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="w-full h-10"
                />
              </div>
              <div className="space-y-2">
                <Label>Ícone</Label>
                <div className="grid grid-cols-5 gap-2">
                  {EMOJI_OPTIONS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      title={label}
                      className={`p-3 rounded-lg border text-xl transition-colors ${formData.icon === value ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted'}`}
                      onClick={() => setFormData({ ...formData, icon: value })}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <div className="p-2 rounded-lg text-2xl" style={{ backgroundColor: formData.color + '20' }}>
                  {formData.icon}
                </div>
                <span className="font-medium">{formData.name || 'Preview'}</span>
              </div>
              <DialogFooter>
                <Button type="submit">Criar</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-pulse text-muted-foreground">Carregando...</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((category) => (
            <Card key={category.category_id} className="hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl text-2xl" style={{ backgroundColor: category.color + '20' }}>
                      {category.icon}
                    </div>
                    <div>
                      <p className="font-semibold">{category.name}</p>
                      {isDefault(category) && (
                        <p className="text-xs text-muted-foreground">Categoria padrão</p>
                      )}
                    </div>
                  </div>
                  {!isDefault(category) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(category.category_id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
