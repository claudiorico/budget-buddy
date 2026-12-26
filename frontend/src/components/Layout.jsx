import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";
import { useAuth } from "../contexts/AuthContext";
import { DonationDialog } from "./DonationDialog";
import {
  Home,
  CreditCard,
  TrendingUp,
  Tags,
  Target,
  User,
  Menu,
  LogOut,
  Sun,
  Moon,
  Settings,
  Heart,
} from "lucide-react";

const NAV_ITEMS = [
  { path: "/dashboard",  label: "Início",     icon: Home },
  { path: "/expenses",   label: "Gastos",     icon: CreditCard },
  { path: "/income",     label: "Receitas",   icon: TrendingUp },
  { path: "/categories", label: "Categorias", icon: Tags },
  { path: "/goals",      label: "Metas",      icon: Target },
  { path: "/profile",    label: "Perfil",     icon: User },
];

export default function Layout({ children, user }) {
  const location = useLocation();
  const { logout } = useAuth();
  const [isDark, setIsDark] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
      setIsDark(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const NavLinks = ({ onItemClick }) => (
    <>
      {NAV_ITEMS.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onItemClick}
            data-testid={`nav-${item.path.slice(1)}`}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              isActive
                ? "bg-primary text-primary-foreground font-semibold"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span className="font-medium">{item.label}</span>
          </Link>
        );
      })}
    </>
  );

  const AppLogo = () => (
    <div className="flex items-center gap-3">
      <div
        className="p-2 rounded-xl"
        style={{ background: "linear-gradient(135deg, #3B0764 0%, #2563EB 100%)" }}
      >
        <img src="/logo-mark.svg" alt="Logo" className="h-5 w-5 brightness-0 invert" />
      </div>
      <span className="text-lg font-bold tracking-tight">Gestão Financeira</span>
    </div>
  );

  const UserCard = () => (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted">
      <Avatar className="h-9 w-9">
        <AvatarImage src={user?.picture} />
        <AvatarFallback className="text-sm font-semibold bg-primary text-primary-foreground">
          {user?.name?.charAt(0) || "U"}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{user?.name}</p>
        <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-grow bg-card border-r border-border">
          {/* Logo */}
          <div className="px-5 py-5 border-b border-border">
            <AppLogo />
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            <NavLinks />
          </nav>

          {/* Donation + User */}
          <div className="p-3 border-t border-border space-y-2">
            <DonationDialog
              trigger={
                <button className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                  <Heart className="h-4 w-4" />
                  Apoiar o projeto
                </button>
              }
            />
            <UserCard />
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 h-16 bg-card border-b border-border">
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" data-testid="mobile-menu-btn" className="rounded-xl">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex flex-col h-full">
              <div className="px-5 py-5 border-b border-border">
                <AppLogo />
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                <NavLinks onItemClick={() => setIsMobileMenuOpen(false)} />
              </nav>
              <div className="p-3 border-t border-border space-y-2">
                <DonationDialog
                  trigger={
                    <button className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                      <Heart className="h-4 w-4" />
                      Apoiar o projeto
                    </button>
                  }
                />
                <UserCard />
              </div>
            </div>
          </SheetContent>
        </Sheet>

        {/* Mobile center logo */}
        <div className="flex items-center gap-2">
          <div
            className="p-1.5 rounded-lg"
            style={{ background: "linear-gradient(135deg, #3B0764 0%, #2563EB 100%)" }}
          >
            <img src="/logo-mark.svg" alt="" className="h-4 w-4 brightness-0 invert" />
          </div>
          <span className="font-bold text-sm">Gestão Financeira</span>
        </div>

        {/* Mobile right: theme + user */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="rounded-xl h-8 w-8">
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="user-menu-btn" className="rounded-xl h-8 w-8">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={user?.picture} />
                  <AvatarFallback className="text-xs font-semibold bg-primary text-primary-foreground">
                    {user?.name?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem disabled className="text-xs">
                {user?.email}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" className="flex items-center cursor-pointer">
                  <Settings className="h-4 w-4 mr-2" />
                  Perfil e Segurança
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-destructive">
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Desktop Top Bar */}
      <div className="hidden lg:flex lg:ml-64 lg:fixed lg:top-0 lg:right-0 lg:left-64 lg:z-40 lg:h-16 lg:items-center lg:justify-end lg:px-6 lg:bg-card lg:border-b lg:border-border">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className="rounded-xl"
            data-testid="theme-toggle-btn"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 rounded-xl" data-testid="desktop-user-menu">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.picture} />
                  <AvatarFallback className="text-sm font-semibold bg-primary text-primary-foreground">
                    {user?.name?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-sm">{user?.name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem disabled className="text-xs">
                {user?.email}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" className="flex items-center cursor-pointer">
                  <Settings className="h-4 w-4 mr-2" />
                  Perfil e Segurança
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-destructive">
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 lg:pt-16 pb-20 lg:pb-0 min-h-screen">
        <div className="p-4 md:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border px-2 py-2 safe-area-pb">
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                data-testid={`bottom-nav-${item.path.slice(1)}`}
                className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors ${
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <item.icon className={`h-5 w-5 ${isActive ? "stroke-[2.5]" : ""}`} />
                <span className={`text-[10px] font-medium ${isActive ? "font-semibold" : ""}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
