import { cn } from '../lib/utils';
import { Check, Gift } from 'lucide-react';

export function PackageCard({ 
  pkg, 
  selected, 
  onSelect,
  disabled = false 
}) {
  const hasBonus = pkg.bonus_tickets > 0;
  
  const formatPrice = (price) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(price);
  };

  return (
    <button
      onClick={() => onSelect(pkg)}
      disabled={disabled}
      className={cn(
        "w-full p-4 rounded-2xl border-2 transition-all duration-200 text-left relative overflow-hidden",
        "min-touch-target",
        selected 
          ? "border-primary bg-cyan-50 ring-2 ring-primary/20" 
          : "border-slate-200 bg-white hover:border-cyan-300 hover:bg-slate-50",
        disabled && "opacity-50 cursor-not-allowed"
      )}
      data-testid={`package-${pkg.tickets}`}
    >
      {hasBonus && (
        <div className="absolute top-0 right-0 bg-accent text-white text-xs font-bold px-3 py-1 rounded-bl-xl">
          <Gift className="w-3 h-3 inline mr-1" />
          +{pkg.bonus_tickets} GRATIS
        </div>
      )}
      
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl font-bold font-heading text-slate-800">
              {pkg.total_tickets}
            </span>
            <span className="text-slate-500 text-sm">tickets</span>
          </div>
          <p className="text-lg font-semibold text-primary">
            {formatPrice(pkg.price)}
          </p>
        </div>
        
        <div className={cn(
          "w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all",
          selected 
            ? "border-primary bg-primary" 
            : "border-slate-300"
        )}>
          {selected && <Check className="w-4 h-4 text-white" />}
        </div>
      </div>
    </button>
  );
}
