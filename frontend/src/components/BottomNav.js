import { NavLink } from 'react-router-dom';
import { Home, Ticket, Trophy, Clock, User } from 'lucide-react';

const navItems = [
  { to: '/', icon: Home, label: 'Inicio' },
  { to: '/my-tickets', icon: Ticket, label: 'Mis Tickets' },
  { to: '/ranking', icon: Trophy, label: 'Ranking' },
  { to: '/history', icon: Clock, label: 'Historial' },
  { to: '/profile', icon: User, label: 'Perfil' },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" data-testid="bottom-nav">
      <div className="max-w-md mx-auto flex items-center justify-around">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `bottom-nav-item min-touch-target ${isActive ? 'active' : ''}`
            }
            data-testid={`nav-${label.toLowerCase().replace(' ', '-')}`}
          >
            <Icon className="w-6 h-6 mb-1" />
            <span className="text-xs font-medium">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
