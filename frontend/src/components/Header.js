import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { User, Shield, LogOut } from 'lucide-react';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

const LOGO_URL = "https://customer-assets.emergentagent.com/job_c3464ba8-5a89-41fc-9f12-72a11cc6063b/artifacts/hu8fw5xx_LOGO%20ALDIA.PNG";

export function Header() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 glass-header">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2" data-testid="header-logo">
          <img 
            src={LOGO_URL} 
            alt="AlDía" 
            className="h-10 w-auto"
            style={{ 
              filter: 'drop-shadow(0 0 0 transparent)',
              mixBlendMode: 'multiply'
            }}
          />
        </Link>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link to="/admin">
              <Button 
                variant="outline" 
                size="sm" 
                className="hidden sm:flex items-center gap-2 rounded-full"
                data-testid="admin-link"
              >
                <Shield className="w-4 h-4" />
                Admin
              </Button>
            </Link>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="rounded-full bg-slate-100 hover:bg-slate-200"
                data-testid="user-menu-trigger"
              >
                <User className="w-5 h-5 text-slate-600" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl">
              <div className="px-3 py-2">
                <p className="font-medium text-sm">{user?.first_name} {user?.last_name}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" className="cursor-pointer" data-testid="profile-link">
                  <User className="w-4 h-4 mr-2" />
                  Mi Perfil
                </Link>
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem asChild>
                  <Link to="/admin" className="cursor-pointer sm:hidden" data-testid="admin-link-mobile">
                    <Shield className="w-4 h-4 mr-2" />
                    Panel Admin
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={logout} 
                className="text-destructive cursor-pointer"
                data-testid="logout-btn"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Cerrar Sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
