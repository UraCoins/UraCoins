import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { ProgressBar } from '../components/ProgressBar';
import { CountdownTimer } from '../components/CountdownTimer';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Ticket, 
  Trophy, 
  Shield, 
  Sparkles,
  ChevronRight,
  Users,
  Clock,
  PartyPopper,
  Zap,
  RotateCcw
} from 'lucide-react';

const LOGO_URL = "https://customer-assets.emergentagent.com/job_rifaaldia/artifacts/i1j4d4el_Logo%20tu%20prima%20fondo%20transparente.png";

// User rank based on tickets purchased
const getUserRank = (ticketCount) => {
  if (ticketCount >= 11) return { name: 'Pro', color: 'bg-purple-500', textColor: 'text-purple-500', message: 'Nivel Pro activado' };
  if (ticketCount >= 6) return { name: 'Herman@', color: 'bg-emerald-500', textColor: 'text-emerald-500', message: 'Estás fuerte hoy' };
  if (ticketCount >= 3) return { name: 'Prim@', color: 'bg-blue-500', textColor: 'text-blue-500', message: 'Ya juegas en serio' };
  return { name: 'Invitad@', color: 'bg-slate-400', textColor: 'text-slate-500', message: 'Estás participando' };
};

export default function HomePage() {
  const { user, isVerified } = useAuth();
  const navigate = useNavigate();
  const [raffle, setRaffle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ranking, setRanking] = useState([]);
  const [myTickets, setMyTickets] = useState([]);

  const fetchData = useCallback(async () => {
    try {
      const activeRaffle = await api.getActiveRaffle();
      setRaffle(activeRaffle);
      
      if (activeRaffle?.id) {
        const [rankingData, ticketsData] = await Promise.all([
          api.getRanking(activeRaffle.id),
          api.getMyTickets(activeRaffle.id).catch(() => [])
        ]);
        setRanking(rankingData.slice(0, 3));
        setMyTickets(ticketsData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleBuyClick = () => {
    if (!isVerified) {
      toast.error('Verifica tu teléfono primero');
      navigate('/verify-phone');
      return;
    }
    if (raffle) {
      navigate(`/buy/${raffle.id}`);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const userRank = getUserRank(myTickets.length);
  const isWinner = raffle?.status === 'completed' && raffle?.winner_user_id === user?.id;

  if (loading) {
    return (
      <div className="page-container pt-6">
        <Skeleton className="h-64 w-full rounded-2xl mb-6" />
        <Skeleton className="h-32 w-full rounded-2xl mb-4" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="page-container pt-6 space-y-6">
      {/* Verification Banner */}
      {!isVerified && (
        <Card className="bg-amber-50 border-amber-200" data-testid="verify-banner">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="font-medium text-sm">Verifica tu teléfono</p>
                  <p className="text-xs text-muted-foreground">Para comprar tickets</p>
                </div>
              </div>
              <Link to="/verify-phone">
                <Button size="sm" className="rounded-full" data-testid="verify-phone-btn">
                  Verificar
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Winner Banner */}
      {isWinner && (
        <Card className="bg-gradient-to-r from-emerald-400 to-emerald-500 border-none shadow-lg" data-testid="winner-banner">
          <CardContent className="p-6 text-center">
            <PartyPopper className="w-12 h-12 mx-auto mb-3 text-white" />
            <h2 className="heading-3 text-white mb-2">¡Felicitaciones!</h2>
            <p className="text-emerald-100 mb-4">Ganaste {formatCurrency(raffle.prize_amount)}</p>
            <Link to={`/claim/${raffle.id}`}>
              <Button className="bg-white hover:bg-slate-100 text-emerald-600 rounded-full" data-testid="claim-prize-btn">
                Reclamar Premio
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* User Rank Card */}
      {myTickets.length > 0 && (
        <Card className="card-base" data-testid="user-rank-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full ${userRank.color} flex items-center justify-center`}>
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Soy</p>
                  <p className={`font-bold text-lg ${userRank.textColor}`}>{userRank.name}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">{myTickets.length}</p>
                <p className="text-xs text-muted-foreground">tickets</p>
              </div>
            </div>
            <p className="text-sm text-center mt-3 text-muted-foreground">{userRank.message}</p>
          </CardContent>
        </Card>
      )}

      {/* No Active Raffle */}
      {!raffle && (
        <Card className="card-base text-center py-12" data-testid="no-raffle">
          <img src={LOGO_URL} alt="Tu Prima" className="h-24 mx-auto mb-6" />
          <h2 className="heading-3 text-slate-700 mb-2">La prima descansa...</h2>
          <p className="text-muted-foreground">
            Pronto habrá un nuevo sorteo. ¡Mantente atento!
          </p>
        </Card>
      )}

      {/* Active Raffle Card */}
      {raffle && (
        <Card className="card-base overflow-hidden" data-testid="active-raffle-card">
          <div className="bg-gradient-to-r from-emerald-500 to-emerald-600 p-6 text-white">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium opacity-90">Sorteo Activo</span>
              <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-medium">
                {raffle.status === 'countdown' ? '¡Sorteando pronto!' : 'En curso'}
              </span>
            </div>
            <h1 className="text-2xl font-bold mb-1">Hoy alguien gana</h1>
            <p className="text-emerald-100 text-sm mb-4">Puede ser tu prima...</p>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold font-heading">
                {formatCurrency(1000000)}
              </span>
              <span className="text-sm opacity-80">Premio Mayor</span>
            </div>
          </div>
          
          <CardContent className="p-6 space-y-6">
            {/* Countdown */}
            {raffle.status === 'countdown' && raffle.countdown_end && (
              <div className="bg-amber-50 rounded-xl p-4 text-center" data-testid="countdown-section">
                <p className="text-sm text-amber-700 mb-2 font-medium">¡El sorteo se acerca!</p>
                <CountdownTimer 
                  endTime={raffle.countdown_end}
                  onComplete={fetchData}
                />
              </div>
            )}

            {/* Progress */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-slate-600">La barra se llena...</span>
                <span className="text-sm font-bold text-primary">{raffle.progress_percentage?.toFixed(1) || 0}%</span>
              </div>
              <ProgressBar value={raffle.progress_percentage || 0} showLabel={false} />
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Cuando llegue al 100%, se sortea
              </p>
            </div>

            {/* All Prizes */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-emerald-50 rounded-xl p-3 text-center">
                <Trophy className="w-5 h-5 mx-auto mb-1 text-emerald-600" />
                <p className="text-sm font-bold text-emerald-700">{formatCurrency(1000000)}</p>
                <p className="text-xs text-muted-foreground">Mayor</p>
              </div>
              <div className="bg-blue-50 rounded-xl p-3 text-center">
                <RotateCcw className="w-5 h-5 mx-auto mb-1 text-blue-600" />
                <p className="text-sm font-bold text-blue-700">{formatCurrency(200000)}</p>
                <p className="text-xs text-muted-foreground">Invertido</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-3 text-center">
                <Zap className="w-5 h-5 mx-auto mb-1 text-purple-600" />
                <p className="text-sm font-bold text-purple-700">{formatCurrency(100000)}</p>
                <p className="text-xs text-muted-foreground">Top Buyer</p>
              </div>
            </div>

            {/* Ticket Price */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-3">
                <Ticket className="w-6 h-6 text-primary" />
                <div>
                  <p className="font-medium">Precio por ticket</p>
                  <p className="text-xs text-muted-foreground">{raffle.total_tickets - raffle.sold_tickets} disponibles</p>
                </div>
              </div>
              <p className="text-xl font-bold text-primary">{formatCurrency(2500)}</p>
            </div>

            {/* CTA Button */}
            {raffle.status === 'active' && (
              <Button 
                onClick={handleBuyClick}
                className="w-full btn-primary h-14 text-lg"
                data-testid="buy-tickets-btn"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                ¡Comprar Tickets!
              </Button>
            )}

            {raffle.status === 'completed' && (
              <div className="text-center py-4" data-testid="raffle-completed">
                <Trophy className="w-10 h-10 mx-auto mb-2 text-amber-500" />
                <p className="font-medium">Sorteo finalizado</p>
                <p className="text-sm text-muted-foreground">
                  Número ganador: <span className="font-mono font-bold">{raffle.winner_ticket}</span>
                </p>
                <p className="text-xs text-primary mt-2">Nuevo sorteo activo pronto...</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Top Buyers */}
      {ranking.length > 0 && (
        <Card className="card-base" data-testid="ranking-preview">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="heading-4 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                Los más activos
              </h3>
              <Link to="/ranking" className="text-primary text-sm font-medium flex items-center">
                Ver todo <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            
            <div className="space-y-3">
              {ranking.map((entry, index) => (
                <div 
                  key={entry.user_id}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                      index === 0 ? 'bg-amber-400 text-amber-900' :
                      index === 1 ? 'bg-slate-300 text-slate-700' :
                      'bg-amber-700 text-amber-100'
                    }`}>
                      {entry.position}
                    </div>
                    <span className="font-medium">{entry.user_name}</span>
                  </div>
                  <span className="font-mono text-sm text-muted-foreground">
                    {entry.tickets_count} tickets
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Trust Badges */}
      <div className="grid grid-cols-3 gap-3 py-4">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-primary/10 rounded-full flex items-center justify-center">
            <Shield className="w-6 h-6 text-primary" />
          </div>
          <p className="text-xs text-muted-foreground">100% Seguro</p>
        </div>
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-primary/10 rounded-full flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
          <p className="text-xs text-muted-foreground">Sorteo Justo</p>
        </div>
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-primary/10 rounded-full flex items-center justify-center">
            <Clock className="w-6 h-6 text-primary" />
          </div>
          <p className="text-xs text-muted-foreground">Pago Inmediato</p>
        </div>
      </div>

      {/* Footer Links */}
      <div className="flex justify-center gap-4 text-xs text-muted-foreground pb-4">
        <Link to="/terms" className="hover:text-primary">Términos</Link>
        <span>•</span>
        <Link to="/privacy" className="hover:text-primary">Privacidad</Link>
      </div>
    </div>
  );
}
