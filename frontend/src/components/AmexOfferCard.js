import { Calendar, DollarSign, CreditCard } from 'lucide-react';
import { format } from 'date-fns';

const AmexOfferCard = ({ offer }) => {
  const getExpiryStatus = (expiryDate) => {
    const now = new Date();
    const expiry = new Date(expiryDate);
    const daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

    if (daysUntilExpiry < 0) return { status: 'expired', label: 'Expired', days: Math.abs(daysUntilExpiry) };
    if (daysUntilExpiry <= 7) return { status: 'urgent', label: 'Urgent', days: daysUntilExpiry };
    if (daysUntilExpiry <= 30) return { status: 'soon', label: 'Expiring Soon', days: daysUntilExpiry };
    return { status: 'safe', label: 'Active', days: daysUntilExpiry };
  };

  const statusStyles = {
    urgent: 'bg-red-50 text-red-700 border-red-200',
    soon: 'bg-amber-50 text-amber-700 border-amber-200',
    safe: 'bg-green-50 text-green-700 border-green-200',
    expired: 'bg-gray-50 text-gray-700 border-gray-200'
  };

  const typeColors = {
    travel_credit: 'bg-blue-100 text-blue-800',
    transportation_credit: 'bg-purple-100 text-purple-800',
    shopping_credit: 'bg-pink-100 text-pink-800',
    entertainment_credit: 'bg-indigo-100 text-indigo-800',
    wellness_credit: 'bg-green-100 text-green-800',
    default: 'bg-gray-100 text-gray-800'
  };

  const expiryInfo = getExpiryStatus(offer.expiration_date);
  const typeColor = typeColors[offer.offer_type] || typeColors.default;

  return (
    <div
      className="bg-white border-2 border-blue-200 shadow-sm hover:shadow-lg transition-all duration-300 rounded-xl p-6 relative overflow-hidden"
      data-testid={`amex-offer-${offer.amex_offer_id}`}
    >
      {/* Amex Badge */}
      <div className="absolute top-4 right-4">
        <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold flex items-center gap-1">
          <CreditCard className="w-3 h-3" strokeWidth={2} />
          AMEX
        </div>
      </div>

      {/* Header */}
      <div className="mb-4 pr-16">
        <h3 className="text-lg font-heading font-semibold tracking-tight text-foreground mb-2">
          {offer.title}
        </h3>
        <div className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${typeColor}`}>
          {offer.offer_type.replace('_', ' ').toUpperCase()}
        </div>
      </div>

      {/* Description */}
      <p className="text-sm text-muted-foreground font-body mb-4 line-clamp-2">
        {offer.description}
      </p>

      {/* Value & Expiry */}
      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-green-600" strokeWidth={2} />
          <span className="text-foreground font-bold text-2xl">${offer.value.toFixed(0)}</span>
          <span className="text-sm text-muted-foreground">value</span>
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
            <span className="text-foreground font-medium">
              {format(new Date(offer.expiration_date), 'MMM dd, yyyy')}
            </span>
          </div>
          <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusStyles[expiryInfo.status]}`}>
            {expiryInfo.label}
          </div>
        </div>
        
        <p className="text-xs text-muted-foreground">
          {expiryInfo.days} {expiryInfo.days === 1 ? 'day' : 'days'} {expiryInfo.status === 'expired' ? 'ago' : 'left'}
        </p>
      </div>

      {/* Terms */}
      {offer.terms && (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1 font-bold">
            Terms & Conditions
          </div>
          <div className="text-xs text-foreground line-clamp-3">{offer.terms}</div>
        </div>
      )}

      {/* Synced timestamp */}
      <div className="mt-4 pt-3 border-t border-gray-200">
        <p className="text-xs text-muted-foreground">
          Last synced: {format(new Date(offer.synced_at), 'MMM dd, yyyy h:mm a')}
        </p>
      </div>
    </div>
  );
};

export default AmexOfferCard;
