import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { 
  ArrowLeft, 
  CreditCard,
  CheckCircle,
  XCircle,
  Clock,
  User,
  Phone,
  Ticket
} from 'lucide-react';
import { toast } from 'sonner';

export default function AdminPayments() {
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState([]);

  const fetchPayments = async () => {
    try {
      const data = await api.admin.getPendingPayments();
      setPayments(data);
    } catch (error) {
      console.error('Error fetching payments:', error);
      toast.error('Error al cargar pagos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleApprove = async (purchaseId) => {
    if (!window.confirm('¿Aprobar este pago y asignar los tickets?')) return;
    
    try {
      const result = await api.admin.approvePayment(purchaseId);
      toast.success(`¡Pago aprobado! ${result.ticket_numbers.length} tickets asignados`);
      fetchPayments();
    } catch (error) {
      toast.error('Error al aprobar pago');
    }
  };

  const handleReject = async (purchaseId) => {
    if (!window.confirm('¿Rechazar este pago?')) return;
    
    try {
      await api.admin.rejectPayment(purchaseId);
      toast.success('Pago rechazado');
      fetchPayments();
    } catch (error) {
      toast.error('Error al rechazar pago');
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('es-CO', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="page-container pt-6 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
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
        <h1 className="heading-2">Pagos Pendientes</h1>
      </div>

      {/* Payments List */}
      {payments.length === 0 ? (
        <Card className="card-base text-center py-12">
          <CreditCard className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="heading-4 mb-2">No hay pagos pendientes</h2>
          <p className="text-muted-foreground">
            Los pagos por aprobar aparecerán aquí
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {payments.map((payment) => (
            <Card key={payment.id} className="card-base" data-testid={`payment-card-${payment.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="w-5 h-5" />
                    {payment.user_name || 'Usuario'}
                  </CardTitle>
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                    Pendiente
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Monto</p>
                    <p className="font-bold text-primary text-lg">{formatCurrency(payment.amount_paid)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Tickets</p>
                    <p className="font-bold">{payment.total_tickets}</p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <span>{payment.user_phone || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-muted-foreground" />
                    <span>Ref: {payment.payment_reference || payment.id.slice(0, 8).toUpperCase()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span>{formatDate(payment.created_at)}</span>
                  </div>
                </div>

                {payment.payment_proof && (
                  <div className="p-3 bg-slate-50 rounded-xl text-sm">
                    <p className="text-muted-foreground">Comprobante:</p>
                    <p>{payment.payment_proof}</p>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={() => handleApprove(payment.id)}
                    className="flex-1 bg-success hover:bg-success/90 rounded-full"
                    data-testid={`approve-payment-${payment.id}`}
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Aprobar
                  </Button>
                  <Button
                    onClick={() => handleReject(payment.id)}
                    variant="outline"
                    className="flex-1 rounded-full text-destructive border-destructive/20"
                    data-testid={`reject-payment-${payment.id}`}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Rechazar
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
