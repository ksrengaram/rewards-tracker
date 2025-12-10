import { Calendar, DollarSign, Tag, Edit, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { format } from 'date-fns';

const CouponCard = ({ coupon, onEdit, onDelete }) => {
  const getExpiryStatus = (expiryDate) => {
    const now = new Date();
    const expiry = new Date(expiryDate);
    const daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

    if (daysUntilExpiry < 0) return { status: 'expired', label: 'Expired', days: Math.abs(daysUntilExpiry) };
    if (daysUntilExpiry <= 7) return { status: 'urgent', label: 'Urgent', days: daysUntilExpiry };
    if (daysUntilExpiry <= 30) return { status: 'soon', label: 'Expiring Soon', days: daysUntilExpiry };
    return { status: 'safe', label: 'Active', days: daysUntilExpiry };
  };

  const expiryInfo = getExpiryStatus(coupon.expiry_date);

  const statusStyles = {
    urgent: 'bg-red-50 text-red-700 border-red-200',
    soon: 'bg-amber-50 text-amber-700 border-amber-200',
    safe: 'bg-green-50 text-green-700 border-green-200',
    expired: 'bg-gray-50 text-gray-700 border-gray-200'
  };

  return (
    <div
      className="bg-white border border-border/60 shadow-sm hover:shadow-md transition-all duration-300 rounded-xl p-6 group"
      data-testid={`coupon-card-${coupon.id}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-heading font-semibold tracking-tight text-foreground mb-1">
            {coupon.card_name}
          </h3>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Tag className="w-3 h-3" strokeWidth={1.5} />
            <span>{coupon.category}</span>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusStyles[expiryInfo.status]}`}>
          {expiryInfo.label}
        </div>
      </div>

      {/* Description */}
      <p className="text-sm text-muted-foreground font-body mb-4 line-clamp-2">
        {coupon.description}
      </p>

      {/* Details */}
      <div className="space-y-2 mb-4">
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
          <span className="text-foreground font-medium">
            {format(new Date(coupon.expiry_date), 'MMM dd, yyyy')}
          </span>
          <span className="text-muted-foreground">
            ({expiryInfo.days} {expiryInfo.days === 1 ? 'day' : 'days'} {expiryInfo.status === 'expired' ? 'ago' : 'left'})
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <DollarSign className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
          <span className="text-foreground font-bold text-lg">${coupon.cost.toFixed(2)}</span>
        </div>
      </div>

      {/* Usage Limits */}
      {coupon.usage_limits && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Usage Limits</div>
          <div className="text-sm text-foreground">{coupon.usage_limits}</div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <Button
          onClick={() => onEdit(coupon)}
          variant="outline"
          size="sm"
          className="flex-1 rounded-lg"
          data-testid={`edit-coupon-${coupon.id}`}
        >
          <Edit className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Edit
        </Button>
        <Button
          onClick={() => onDelete(coupon.id)}
          variant="outline"
          size="sm"
          className="flex-1 rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700"
          data-testid={`delete-coupon-${coupon.id}`}
        >
          <Trash2 className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Delete
        </Button>
      </div>
    </div>
  );
};

export default CouponCard;