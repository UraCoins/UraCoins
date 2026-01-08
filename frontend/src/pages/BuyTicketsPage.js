import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { PackageCard } from '../components/PackageCard';
import { ProgressBar } from '../components/ProgressBar';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Loader2, 
  ArrowLeft, 
  CreditCard, 
  Ticket, 
  CheckCircle, 
  Shield,
  Copy,
  Clock,
  Smartphone
} from 'lucide-react';

export default function BuyTicketsPage() {
  const { raffleId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [raffle, setRaffle] = useState(null);
  const [packages, setPackages] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
  
  // Payment flow state
  const [step, setStep] = useState('select'); // select, payment, proof, pending, complete
  const [purchaseId, setPurchaseId] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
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
      setPurchaseId(result.id);
      
      // Get payment info
      const payment = await api.getPaymentInfo(result.id);
      setPaymentInfo(payment);
      setStep('payment');
      
      toast.success('¡Orden creada! Realiza el pago');
    } catch (error) {
      const message = error.response?.data?.detail || 'Error al crear la orden';
      toast.error(message);
    } finally {
      setPurchasing(false);
    }
  };

  const copyNequiNumber = () => {
    if (paymentInfo?.nequi_number) {
      navigator.clipboard.writeText(paymentInfo.nequi_number);
      toast.success('¡Número copiado!');
    }
  };

  const copyReference = () => {
    if (paymentInfo?.reference) {
      navigator.clipboard.writeText(paymentInfo.reference);
      toast.success('¡Referencia copiada!');
    }
  };

  const handleSubmitProof = async () => {
    setSubmittingProof(true);
    try {
      await api.submitPaymentProof(purchaseId, 'Comprobante de pago Nequi');
      setStep('pending');
      toast.success('¡Comprobante enviado!');
    } catch (error) {
      const message = error.response?.data?.detail || 'Error al enviar comprobante';
      toast.error(message);
    } finally {
      setSubmittingProof(false);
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
      </div>
    );
  }

  // Step: Pending approval
  if (step === 'pending') {
    return (
      <div className="page-container pt-6">
        <Card className="card-base text-center py-8" data-testid="payment-pending">
          <Clock className="w-20 h-20 text-amber-500 mx-auto mb-4 animate-pulse" />
          <h2 className="heading-2 mb-2">Verificando Pago</h2>
          <p className="text-muted-foreground mb-6">
            Tu comprobante está siendo revisado.<br/>
            Tus tickets serán asignados en minutos.
          </p>
          
          <div className="bg-amber-50 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm text-amber-800">
              <strong>Referencia:</strong> {paymentInfo?.reference}<br/>
              <strong>Monto:</strong> {formatCurrency(paymentInfo?.amount)}<br/>
              <strong>Tickets:</strong> {selectedPackage?.total_tickets}
            </p>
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
              onClick={() => navigate('/')}
              variant="outline"
              className="w-full h-12 rounded-full"
            >
              Volver al Inicio
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Step: Payment with Nequi
  if (step === 'payment') {
    return (
      <div className="page-container pt-6 space-y-6">
        <Button 
          variant="ghost" 
          onClick={() => setStep('select')}
          className="mb-2"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Volver
        </Button>

        <Card className="card-base" data-testid="payment-card">
          <CardHeader className="text-center pb-4">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Smartphone className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="heading-3">Paga con Nequi</CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {/* Amount */}
            <div className="text-center p-4 bg-slate-50 rounded-xl">
              <p className="text-sm text-muted-foreground mb-1">Total a pagar</p>
              <p className="text-3xl font-bold text-primary">
                {formatCurrency(paymentInfo?.amount)}
              </p>
            </div>

            {/* Nequi Number */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Número Nequi</label>
              <div className="flex items-center gap-2">
                <div className="flex-1 p-4 bg-slate-800 text-white rounded-xl font-mono text-xl text-center">
                  {paymentInfo?.nequi_number}
                </div>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={copyNequiNumber}
                  className="h-14 w-14 rounded-xl"
                  data-testid="copy-nequi-btn"
                >
                  <Copy className="w-5 h-5" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                A nombre de: <strong>{paymentInfo?.nequi_holder}</strong>
              </p>
            </div>

            {/* Reference */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Referencia (incluir en descripción)</label>
              <div className="flex items-center gap-2">
                <div className="flex-1 p-3 bg-amber-50 border border-amber-200 rounded-xl font-mono text-center text-amber-800">
                  {paymentInfo?.reference}
                </div>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={copyReference}
                  className="h-12 w-12 rounded-xl"
                  data-testid="copy-ref-btn"
                >
                  <Copy className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-blue-50 rounded-xl p-4">
              <h4 className="font-semibold text-blue-800 mb-2">Instrucciones:</h4>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Abre Nequi en tu celular</li>
                <li>Envía el monto exacto al número de arriba</li>
                <li>En la descripción escribe: <strong>{paymentInfo?.reference}</strong></li>
                <li>Vuelve aquí y confirma tu pago</li>
              </ol>
            </div>

            {/* Confirm Payment */}
            <Button
              onClick={handleSubmitProof}
              disabled={submittingProof}
              className="w-full btn-primary h-14 text-lg"
              data-testid="confirm-payment-btn"
            >
              {submittingProof ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Ya Realicé el Pago
                </>
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Tu compra será verificada y los tickets asignados en minutos
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Step: Select package
  return (
    <div className="page-container pt-6 space-y-6">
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

      {/* Payment Method Info */}
      <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
        <Smartphone className="w-8 h-8 text-primary" />
        <div>
          <p className="font-medium">Pago con Nequi</p>
          <p className="text-sm text-muted-foreground">Transferencia inmediata y segura</p>
        </div>
      </div>

      {/* CTA Button */}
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
            Continuar al Pago
          </>
        )}
      </Button>

      <div className="flex items-center gap-2 justify-center text-sm text-muted-foreground">
        <Shield className="w-4 h-4" />
        <span>Pago 100% seguro</span>
      </div>
    </div>
  );
}
