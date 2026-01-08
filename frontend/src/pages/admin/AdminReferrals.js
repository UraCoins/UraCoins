import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { 
  ArrowLeft, 
  Users,
  Trophy,
  Gift,
  DollarSign
} from 'lucide-react';
import { toast } from 'sonner';

export default function AdminReferrals() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const fetchReferrals = async () => {
    try {
      const result = await api.admin.getReferralRanking();
      setData(result);
    } catch (error) {
      console.error('Error fetching referrals:', error);
      toast.error('Error al cargar referidos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferrals();
  }, []);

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
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="page-container pt-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/admin">
          <Button variant="ghost" size="icon" className="rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <h1 className="heading-2">Referidos</h1>
      </div>

      {/* Prize Info */}
      <Card className="card-base bg-gradient-to-r from-amber-50 to-orange-50">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Trophy className="w-10 h-10 text-amber-500" />
              <div>
                <h3 className="font-semibold">Premio Mensual</h3>
                <p className="text-sm text-muted-foreground">{data?.month}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-amber-600">{formatCurrency(data?.prize)}</p>
              <p className="text-xs text-muted-foreground">Para el #1</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ranking */}
      {(!data?.ranking || data.ranking.length === 0) ? (
        <Card className="card-base text-center py-12">
          <Users className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="heading-4 mb-2">No hay referidos este mes</h2>
          <p className="text-muted-foreground">
            El ranking se actualizará cuando haya referidos
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.ranking.map((entry) => (
            <Card 
              key={entry.user_id}
              className={`card-base ${entry.position === 1 ? 'border-amber-300 bg-amber-50' : ''}`}
              data-testid={`referral-entry-${entry.position}`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                      entry.position === 1 ? 'bg-amber-400 text-amber-900' :
                      entry.position === 2 ? 'bg-slate-300 text-slate-700' :
                      entry.position === 3 ? 'bg-amber-700 text-amber-100' :
                      'bg-slate-200 text-slate-600'
                    }`}>
                      {entry.position}
                    </div>
                    <div>
                      <p className="font-medium">{entry.name}</p>
                      <p className="text-sm text-muted-foreground">{entry.email}</p>
                      <p className="text-xs text-muted-foreground">{entry.phone}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-primary">{entry.monthly_referrals}</p>
                    <p className="text-xs text-muted-foreground">este mes</p>
                    <p className="text-xs text-muted-foreground">{entry.total_referrals} total</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
