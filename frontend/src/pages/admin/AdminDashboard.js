import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { 
  Users, 
  Ticket, 
  Trophy, 
  DollarSign, 
  FileCheck,
  CreditCard,
  Settings,
  ArrowLeft,
  RefreshCw,
  Play
} from 'lucide-react';
import { toast } from 'sonner';

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [executing, setExecuting] = useState(false);

  const fetchDashboard = async () => {
    try {
      const data = await api.admin.getDashboard();
      setDashboard(data);
    } catch (error) {
      console.error('Error fetching dashboard:', error);
      toast.error('Error al cargar dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleExecuteDraw = async () => {
    if (!dashboard?.active_raffle?.id) return;
    
    if (!window.confirm('¿Ejecutar el sorteo ahora? Esta acción no se puede deshacer.')) {
      return;
    }
    
    setExecuting(true);
    try {
      const result = await api.admin.executeDraw(dashboard.active_raffle.id);
      toast.success(`Sorteo ejecutado! Ganador: ${result.winning_number}`);
      fetchDashboard();
    } catch (error) {
      const message = error.response?.data?.detail || 'Error al ejecutar sorteo';
      toast.error(message);
    } finally {
      setExecuting(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="page-container pt-6 space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="page-container pt-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="heading-2">Panel Admin</h1>
        </div>
        <Button 
          variant="outline" 
          size="icon"
          onClick={fetchDashboard}
          className="rounded-full"
          data-testid="refresh-dashboard"
        >
          <RefreshCw className="w-5 h-5" />
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="card-base" data-testid="stat-users">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{dashboard?.total_users || 0}</p>
                <p className="text-xs text-muted-foreground">Usuarios</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-base" data-testid="stat-raffles">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
                <Ticket className="w-5 h-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{dashboard?.total_raffles || 0}</p>
                <p className="text-xs text-muted-foreground">Sorteos</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-base" data-testid="stat-completed">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{dashboard?.completed_raffles || 0}</p>
                <p className="text-xs text-muted-foreground">Completados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-base" data-testid="stat-revenue">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-lg font-bold">{formatCurrency(dashboard?.total_revenue || 0)}</p>
                <p className="text-xs text-muted-foreground">Ingresos</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Raffle */}
      {dashboard?.active_raffle && (
        <Card className="card-base border-primary/30" data-testid="active-raffle-admin">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Sorteo Activo</CardTitle>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                dashboard.active_raffle.status === 'countdown' 
                  ? 'bg-accent/10 text-accent' 
                  : 'bg-success/10 text-success'
              }`}>
                {dashboard.active_raffle.status === 'countdown' ? 'En cuenta regresiva' : 'Activo'}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <h3 className="font-semibold">{dashboard.active_raffle.name}</h3>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Vendidos</p>
                <p className="font-bold">{dashboard.active_raffle.sold_tickets} / {dashboard.active_raffle.total_tickets}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Progreso</p>
                <p className="font-bold">
                  {((dashboard.active_raffle.sold_tickets / dashboard.active_raffle.total_tickets) * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            {dashboard.active_raffle.sold_tickets > 0 && (
              <Button
                onClick={handleExecuteDraw}
                disabled={executing}
                className="w-full bg-accent hover:bg-accent/90 rounded-full"
                data-testid="execute-draw-btn"
              >
                <Play className="w-5 h-5 mr-2" />
                {executing ? 'Ejecutando...' : 'Ejecutar Sorteo Ahora'}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="space-y-3">
        <h2 className="heading-4">Acciones Rápidas</h2>
        
        <Link to="/admin/raffles">
          <Card className="card-base card-interactive">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Ticket className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Gestionar Sorteos</p>
                  <p className="text-xs text-muted-foreground">Crear, ver y administrar</p>
                </div>
              </div>
              <ArrowLeft className="w-5 h-5 text-muted-foreground rotate-180" />
            </CardContent>
          </Card>
        </Link>

        <Link to="/admin/payments">
          <Card className="card-base card-interactive border-amber-200">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <p className="font-medium">Pagos Pendientes</p>
                  <p className="text-xs text-muted-foreground">Aprobar pagos Nequi</p>
                </div>
              </div>
              <ArrowLeft className="w-5 h-5 text-muted-foreground rotate-180" />
            </CardContent>
          </Card>
        </Link>

        <Link to="/admin/claims">
          <Card className="card-base card-interactive">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
                  <FileCheck className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="font-medium">Reclamos de Premio</p>
                  <p className="text-xs text-muted-foreground">
                    {dashboard?.pending_claims || 0} pendientes
                  </p>
                </div>
              </div>
              <ArrowLeft className="w-5 h-5 text-muted-foreground rotate-180" />
            </CardContent>
          </Card>
        </Link>

        <Link to="/admin/referrals">
          <Card className="card-base card-interactive">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-purple-500" />
                </div>
                <div>
                  <p className="font-medium">Ranking Referidos</p>
                  <p className="text-xs text-muted-foreground">Premio mensual $1M</p>
                </div>
              </div>
              <ArrowLeft className="w-5 h-5 text-muted-foreground rotate-180" />
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
