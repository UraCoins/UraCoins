import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { PackageCard } from '../components/PackageCard';
import { ProgressBar } from '../components/ProgressBar';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, CreditCard, Ticket, CheckCircle, Shield } from 'lucide-react';

export default function BuyTicketsPage() {
  const { raffleId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [raffle, setRaffle] = useState(null);
  const [packages, setPackages] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [purchaseComplete, setPurchaseComplete] = useState(false);
  const [purchasedTickets, setPurchasedTickets] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [raffleData, packagesData] = await Promise.all([
          api.getRaffle(raffleId),
          api.getPackages()
        ]);
        setRaffle(raffleData);
        setPackages(packagesData);
        // Default select first package
        if (packagesData.length > 0) {
          setSelectedPackage(packagesData[0]);
        }
      } catch (error) {
        toast.error('Error al cargar el sorteo');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [raffleId, navigate]);

  const handlePurchase = async () => {
    if (!selectedPackage) {
      toast.error('Selecciona un paquete');
      return;
    }

    setPurchasing(true);
    try {
      const result = await api.buyTickets(raffleId, selectedPackage.tickets);
      setPurchasedTickets(result.ticket_numbers);
      setPurchaseComplete(true);
      toast.success('¡Compra exitosa!');
    } catch (error) {
      const message = error.response?.data?.detail || 'Error al comprar';
      toast.error(message);
    } finally {
      setPurchasing(false);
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
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (purchaseComplete) {
    return (
      <div className="page-container pt-6">
        <Card className="card-base text-center py-8" data-testid="purchase-success">
          <CheckCircle className="w-20 h-20 text-success mx-auto mb-4" />
          <h2 className="heading-2 mb-2">¡Compra Exitosa!</h2>
          <p className="text-muted-foreground mb-6">
            Tus {purchasedTickets.length} tickets han sido asignados
          </p>
          
          <div className="bg-slate-50 rounded-xl p-4 mb-6">
            <p className="text-sm text-muted-foreground mb-3">Tus números:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {purchasedTickets.map((number) => (
                <span 
                  key={number}
                  className="ticket-number text-sm"
                >
                  {number}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Button 
              onClick={() => navigate('/my-tickets')}
              className="w-full btn-primary"
              data-testid="view-tickets-btn"
            >
              <Ticket className="w-5 h-5 mr-2" />
              Ver Mis Tickets
            </Button>
            <Button 
              onClick={() => {
                setPurchaseComplete(false);
                setSelectedPackage(packages[0]);
              }}
              variant="outline"
              className="w-full h-12 rounded-full"
              data-testid="buy-more-btn"
            >
              Comprar Más
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-container pt-6 space-y-6">
      {/* Back Button */}
      <Button 
        variant="ghost" 
        onClick={() => navigate('/')}
        className="mb-2"
        data-testid="back-btn"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Volver
      </Button>

      {/* Raffle Info */}
      <Card className="card-base" data-testid="raffle-info">
        <CardContent className="p-4">
          <h1 className="heading-4 mb-2">{raffle?.name}</h1>
          <ProgressBar value={raffle?.progress_percentage || 0} />
          <p className="text-sm text-muted-foreground mt-2">
            {raffle?.total_tickets - raffle?.sold_tickets} tickets disponibles
          </p>
        </CardContent>
      </Card>

      {/* Package Selection */}
      <div>
        <h2 className="heading-4 mb-4">Selecciona tu paquete</h2>
        <div className="space-y-3">
          {packages.map((pkg) => (
            <PackageCard
              key={pkg.tickets}
              pkg={pkg}
              selected={selectedPackage?.tickets === pkg.tickets}
              onSelect={setSelectedPackage}
            />
          ))}
        </div>
      </div>

      {/* Order Summary */}
      {selectedPackage && (
        <Card className="card-base bg-slate-50" data-testid="order-summary">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Resumen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tickets</span>
              <span>{selectedPackage.tickets}</span>
            </div>
            {selectedPackage.bonus_tickets > 0 && (
              <div className="flex justify-between text-success">
                <span>Tickets gratis</span>
                <span>+{selectedPackage.bonus_tickets}</span>
              </div>
            )}
            <div className="flex justify-between font-medium">
              <span>Total tickets</span>
              <span>{selectedPackage.total_tickets}</span>
            </div>
            <div className="border-t pt-3 flex justify-between">
              <span className="font-medium">Total a pagar</span>
              <span className="text-xl font-bold text-primary">
                {formatCurrency(selectedPackage.price)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Shield className="w-4 h-4" />
          <span>Pago seguro simulado para MVP</span>
        </div>
        
        <Button
          onClick={handlePurchase}
          disabled={!selectedPackage || purchasing}
          className="w-full btn-primary h-14 text-lg"
          data-testid="confirm-purchase-btn"
        >
          {purchasing ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <>
              <CreditCard className="w-5 h-5 mr-2" />
              Confirmar Compra
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
