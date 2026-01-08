import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { TicketNumber } from '../components/TicketNumber';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Ticket, Clock, Trophy } from 'lucide-react';

export default function MyTicketsPage() {
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [activeRaffle, setActiveRaffle] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [ticketsData, purchasesData, raffleData] = await Promise.all([
          api.getMyTickets(),
          api.getMyPurchases(),
          api.getActiveRaffle()
        ]);
        setTickets(ticketsData);
        setPurchases(purchasesData);
        setActiveRaffle(raffleData);
      } catch (error) {
        console.error('Error fetching tickets:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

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
      minute: '2-digit'
    });
  };

  // Group tickets by raffle
  const ticketsByRaffle = tickets.reduce((acc, ticket) => {
    if (!acc[ticket.raffle_id]) {
      acc[ticket.raffle_id] = [];
    }
    acc[ticket.raffle_id].push(ticket);
    return acc;
  }, {});

  const activeTickets = activeRaffle ? ticketsByRaffle[activeRaffle.id] || [] : [];
  const pastTickets = Object.entries(ticketsByRaffle)
    .filter(([raffleId]) => raffleId !== activeRaffle?.id)
    .flatMap(([_, tix]) => tix);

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
      <h1 className="heading-2">Mis Tickets</h1>

      {tickets.length === 0 ? (
        <Card className="card-base text-center py-12" data-testid="no-tickets">
          <Ticket className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="heading-4 mb-2">No tienes tickets</h2>
          <p className="text-muted-foreground">
            Compra tickets para participar en el sorteo
          </p>
        </Card>
      ) : (
        <Tabs defaultValue="active" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-12 rounded-full bg-slate-100">
            <TabsTrigger value="active" className="rounded-full" data-testid="active-tickets-tab">
              <Ticket className="w-4 h-4 mr-2" />
              Activos ({activeTickets.length})
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-full" data-testid="history-tickets-tab">
              <Clock className="w-4 h-4 mr-2" />
              Historial ({pastTickets.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="mt-6 space-y-4">
            {activeTickets.length === 0 ? (
              <Card className="card-base text-center py-8">
                <p className="text-muted-foreground">
                  No tienes tickets en el sorteo activo
                </p>
              </Card>
            ) : (
              <Card className="card-base" data-testid="active-tickets-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Ticket className="w-5 h-5 text-primary" />
                    {activeRaffle?.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {activeTickets.map((ticket) => (
                      <TicketNumber
                        key={ticket.id}
                        number={ticket.number}
                        isWinner={ticket.is_winner}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="history" className="mt-6 space-y-4">
            {pastTickets.length === 0 ? (
              <Card className="card-base text-center py-8">
                <p className="text-muted-foreground">
                  No tienes tickets en sorteos anteriores
                </p>
              </Card>
            ) : (
              pastTickets.map((ticket) => (
                <Card key={ticket.id} className="card-base">
                  <CardContent className="p-4 flex items-center justify-between">
                    <TicketNumber number={ticket.number} isWinner={ticket.is_winner} />
                    {ticket.is_winner && (
                      <div className="flex items-center gap-1 text-amber-500">
                        <Trophy className="w-5 h-5" />
                        <span className="font-medium">Ganador</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Recent Purchases */}
      {purchases.length > 0 && (
        <div className="mt-8">
          <h2 className="heading-4 mb-4">Compras Recientes</h2>
          <div className="space-y-3">
            {purchases.slice(0, 5).map((purchase) => (
              <Card key={purchase.id} className="card-base" data-testid={`purchase-${purchase.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">
                      {purchase.total_tickets} tickets
                    </span>
                    <span className="text-primary font-bold">
                      {formatCurrency(purchase.amount_paid)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(purchase.created_at)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
