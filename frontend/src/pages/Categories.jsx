import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { toast } from "sonner";
import { Plus, Trash2, ShoppingCart, ShoppingBag, Gift, Fuel, Home, Tag, Utensils, Car, Plane, Heart } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ICON_MAP = {
  "shopping-cart": ShoppingCart,
  "shopping-bag": ShoppingBag,
  "gift": Gift,
  "fuel": Fuel,
  "home": Home,
  "tag": Tag,
  "utensils": Utensils,
  "car": Car,
  "plane": Plane,
  "heart": Heart,
};

const AVAILABLE_ICONS = [
  { value: "tag", label: "Tag", Icon: Tag },
  { value: "shopping-cart", label: "Carrinho", Icon: ShoppingCart },
  { value: "shopping-bag", label: "Sacola", Icon: ShoppingBag },
  { value: "gift", label: "Presente", Icon: Gift },
  { value: "fuel", label: "Combustível", Icon: Fuel },
  { value: "home", label: "Casa", Icon: Home },
  { value: "utensils", label: "Alimentação", Icon: Utensils },
  { value: "car", label: "Transporte", Icon: Car },
  { value: "plane", label: "Viagem", Icon: Plane },
  { value: "heart", label: "Saúde", Icon: Heart },
];

const COLOR_PRESETS = [
  "#22C55E", "#6366F1", "#EC4899", "#F59E0B", "#8B5CF6",
  "#64748B", "#EF4444", "#14B8A6", "#F97316", "#06B6D4",
];

export default function Categories({ user }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    color: "#22C55E",
    icon: "tag",
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API}/categories`, {
        credentials: "include",
      });
      if (response.ok) {
        setCategories(await response.json());
      }
    } catch (error) {
      toast.error("Erro ao carregar categorias");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success("Categoria criada com sucesso!");
        setIsAddDialogOpen(false);
        resetForm();
        fetchCategories();
      } else {
        toast.error("Erro ao criar categoria");
      }
    } catch (error) {
      toast.error("Erro ao criar categoria");
    }
  };

  const handleDelete = async (categoryId) => {
    if (!window.confirm("Tem certeza que deseja excluir esta categoria?")) return;

    try {
      const response = await fetch(`${API}/categories/${categoryId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        toast.success("Categoria excluída com sucesso!");
        fetchCategories();
      } else {
        const error = await response.json();
        toast.error(error.detail || "Erro ao excluir categoria");
      }
    } catch (error) {
      toast.error("Erro ao excluir categoria");
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      color: "#22C55E",
      icon: "tag",
    });
  };

  const getIcon = (iconName) => {
    return ICON_MAP[iconName] || Tag;
  };

  return (
    <div data-testid="categories-page" className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Categorias</h1>
          <p className="text-muted-foreground">
            Gerencie as categorias para organizar seus gastos
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-category-btn">
              <Plus className="h-4 w-4 mr-2" />
              Nova Categoria
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Categoria</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="Ex: Restaurantes"
                  data-testid="category-name-input"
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
                      className={`w-8 h-8 rounded-full transition-transform hover:scale-110 ${
                        formData.color === color
                          ? "ring-2 ring-offset-2 ring-primary"
                          : ""
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, color })}
                      data-testid={`color-${color}`}
                    />
                  ))}
                </div>
                <Input
                  type="color"
                  value={formData.color}
                  onChange={(e) =>
                    setFormData({ ...formData, color: e.target.value })
                  }
                  className="w-full h-10"
                  data-testid="category-color-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Ícone</Label>
                <div className="grid grid-cols-5 gap-2">
                  {AVAILABLE_ICONS.map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      className={`p-3 rounded-lg border transition-colors ${
                        formData.icon === value
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-muted"
                      }`}
                      onClick={() => setFormData({ ...formData, icon: value })}
                      title={label}
                      data-testid={`icon-${value}`}
                    >
                      <Icon className="h-5 w-5 mx-auto" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <div
                  className="p-2 rounded-lg"
                  style={{ backgroundColor: formData.color + "20" }}
                >
                  {(() => {
                    const IconComponent = getIcon(formData.icon);
                    return (
                      <IconComponent
                        className="h-5 w-5"
                        style={{ color: formData.color }}
                      />
                    );
                  })()}
                </div>
                <span className="font-medium">
                  {formData.name || "Preview da categoria"}
                </span>
              </div>

              <DialogFooter>
                <Button type="submit" data-testid="submit-category-btn">
                  Criar Categoria
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Categories Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-pulse text-muted-foreground">
            Carregando categorias...
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="categories-grid">
          {categories.map((category) => {
            const IconComponent = getIcon(category.icon);
            return (
              <Card
                key={category.category_id}
                className="hover:shadow-lg transition-shadow"
                data-testid={`category-card-${category.category_id}`}
              >
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="p-3 rounded-xl"
                        style={{ backgroundColor: category.color + "20" }}
                      >
                        <IconComponent
                          className="h-6 w-6"
                          style={{ color: category.color }}
                        />
                      </div>
                      <div>
                        <p className="font-semibold">{category.name}</p>
                        {category.is_default && (
                          <p className="text-xs text-muted-foreground">
                            Categoria padrão
                          </p>
                        )}
                      </div>
                    </div>
                    {!category.is_default && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(category.category_id)}
                        className="text-muted-foreground hover:text-destructive"
                        data-testid={`delete-category-${category.category_id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {categories.length === 0 && !loading && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <p>Nenhuma categoria encontrada</p>
            <p className="text-sm">Crie uma nova categoria para começar</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
