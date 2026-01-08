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
  PartyPopper
} from 'lucide-react';

const LOGO_URL = "https://customer-assets.emergentagent.com/job_c3464ba8-5a89-41fc-9f12-72a11cc6063b/artifacts/hu8fw5xx_LOGO%20ALDIA.PNG";

export default function HomePage() {
  const { user, isVerified } = useAuth();
  const navigate = useNavigate();
  const [raffle, setRaffle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ranking, setRanking] = useState([]);

  const fetchData = useCallback(async () => {
    try {
      const activeRaffle = await api.getActiveRaffle();
      setRaffle(activeRaffle);
      
      if (activeRaffle?.id) {
        const rankingData = await api.getRanking(activeRaffle.id);
        setRanking(rankingData.slice(0, 3));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleBuyClick = () => {
    if (!isVerified) {
      toast.error('Debes verificar tu teléfono primero');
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

  // Check if user is the winner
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
        <Card className="bg-accent/10 border-accent/20" data-testid="verify-banner">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-accent" />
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
        <Card className="bg-gradient-to-r from-amber-400 to-amber-500 border-none shadow-lg" data-testid="winner-banner">
          <CardContent className="p-6 text-center">
            <PartyPopper className="w-12 h-12 mx-auto mb-3 text-slate-800" />
            <h2 className="heading-3 text-slate-900 mb-2">¡Felicitaciones!</h2>
            <p className="text-slate-800 mb-4">Ganaste {formatCurrency(raffle.prize_amount)}</p>
            <Link to={`/claim/${raffle.id}`}>
              <Button className="bg-slate-900 hover:bg-slate-800 text-white rounded-full" data-testid="claim-prize-btn">
                Reclamar Premio
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* No Active Raffle */}
      {!raffle && (
        <Card className="card-base text-center py-12" data-testid="no-raffle">
          <img src={LOGO_URL} alt="AlDía" className="h-20 mx-auto mb-6 opacity-50" />
          <h2 className="heading-3 text-slate-700 mb-2">No hay sorteo activo</h2>
          <p className="text-muted-foreground">
            Pronto habrá un nuevo sorteo. ¡Mantente atento!
          </p>
        </Card>
      )}

      {/* Active Raffle Card */}
      {raffle && (
        <Card className="card-base overflow-hidden" data-testid="active-raffle-card">
          <div className="bg-gradient-to-r from-cyan-500 to-cyan-600 p-6 text-white">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium opacity-90">Sorteo Activo</span>
              <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-medium">
                {raffle.status === 'countdown' ? 'En cuenta regresiva' : 'En curso'}
              </span>
            </div>
            <h1 className="heading-2 text-white mb-2">{raffle.name}</h1>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold font-heading">
                {formatCurrency(raffle.prize_amount)}
              </span>
              <span className="text-sm opacity-80">en premios</span>
            </div>
          </div>
          
          <CardContent className="p-6 space-y-6">
            {/* Countdown */}
            {raffle.status === 'countdown' && raffle.countdown_end && (
              <div className="bg-accent/10 rounded-xl p-4" data-testid="countdown-section">
                <p className="text-sm text-slate-600 mb-2">¡Sorteo en:</p>
                <CountdownTimer 
                  endTime={raffle.countdown_end}
                  onComplete={fetchData}
                />
              </div>
            )}

            {/* Progress */}
            <div>
              <ProgressBar value={raffle.progress_percentage} />
              <div className="flex justify-between mt-2 text-sm text-muted-foreground">
                <span>{raffle.sold_tickets} vendidos</span>
                <span>{raffle.total_tickets} total</span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <Ticket className="w-6 h-6 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold text-slate-800">{formatCurrency(raffle.ticket_price)}</p>
                <p className="text-xs text-muted-foreground">por ticket</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4 text-center">
                <Users className="w-6 h-6 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold text-slate-800">{raffle.total_tickets - raffle.sold_tickets}</p>
                <p className="text-xs text-muted-foreground">disponibles</p>
              </div>
            </div>

            {/* CTA Button */}
            {raffle.status === 'active' && (
              <Button 
                onClick={handleBuyClick}
                className="w-full btn-primary h-14 text-lg"
                data-testid="buy-tickets-btn"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                Comprar Tickets
              </Button>
            )}

            {raffle.status === 'completed' && (
              <div className="text-center py-4" data-testid="raffle-completed">
                <Trophy className="w-10 h-10 mx-auto mb-2 text-amber-500" />
                <p className="font-medium">Sorteo finalizado</p>
                <p className="text-sm text-muted-foreground">
                  Número ganador: <span className="font-mono font-bold">{raffle.winner_ticket}</span>
                </p>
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
                Top Compradores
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
          <p className="text-xs text-muted-foreground">RNG Verificado</p>
        </div>
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-primary/10 rounded-full flex items-center justify-center">
            <Clock className="w-6 h-6 text-primary" />
          </div>
          <p className="text-xs text-muted-foreground">Pago Inmediato</p>
        </div>
      </div>
    </div>
  );
}
