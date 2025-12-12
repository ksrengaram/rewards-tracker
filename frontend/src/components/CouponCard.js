import { useState } from 'react';
import { Calendar, DollarSign, Tag, Edit, Trash2, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from './ui/button';
import { format } from 'date-fns';

const CouponCard = ({ coupon, onEdit, onDelete, onAddEntry, onEditEntry, onDeleteEntry, onToggleUsed }) => {
  const [expanded, setExpanded] = useState(false);
  
  // Get the first available link from entries
  const getFirstLink = () => {
    const entryWithLink = coupon.entries?.find(entry => entry.link);
    return entryWithLink?.link || null;
  };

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

  // Get the most urgent entry status
  const getMostUrgentStatus = () => {
    if (!coupon.entries || coupon.entries.length === 0) return null;
    
    const statuses = coupon.entries.map(entry => getExpiryStatus(entry.expiry_date));
    if (statuses.some(s => s.status === 'expired')) return getExpiryStatus(coupon.entries[0].expiry_date);
    if (statuses.some(s => s.status === 'urgent')) return statuses.find(s => s.status === 'urgent');
    if (statuses.some(s => s.status === 'soon')) return statuses.find(s => s.status === 'soon');
    return statuses[0];
  };

  const totalAmount = coupon.entries?.reduce((sum, entry) => sum + entry.amount, 0) || 0;
  const usedAmount = coupon.entries?.filter(e => e.used).reduce((sum, entry) => sum + entry.amount, 0) || 0;
  const unusedAmount = totalAmount - usedAmount;
  const mostUrgent = getMostUrgentStatus();
  const firstLink = getFirstLink();
  
  // Color scheme based on urgency
  const colorSchemes = {
    urgent: {
      border: 'border-red-300',
      bg: 'bg-red-50',
      hover: 'hover:border-red-400',
      shadow: 'hover:shadow-red-100'
    },
    soon: {
      border: 'border-amber-300',
      bg: 'bg-amber-50',
      hover: 'hover:border-amber-400',
      shadow: 'hover:shadow-amber-100'
    },
    safe: {
      border: 'border-green-300',
      bg: 'bg-green-50',
      hover: 'hover:border-green-400',
      shadow: 'hover:shadow-green-100'
    },
    expired: {
      border: 'border-gray-300',
      bg: 'bg-gray-50',
      hover: 'hover:border-gray-400',
      shadow: 'hover:shadow-gray-100'
    },
    default: {
      border: 'border-border/60',
      bg: 'bg-white',
      hover: 'hover:border-border',
      shadow: 'hover:shadow-md'
    }
  };
  
  const colorScheme = mostUrgent ? colorSchemes[mostUrgent.status] : colorSchemes.default;

  return (
    <div
      className={`${colorScheme.bg} border-2 ${colorScheme.border} ${colorScheme.hover} shadow-sm ${colorScheme.shadow} transition-all duration-300 rounded-xl overflow-hidden group`}
      data-testid={`coupon-card-${coupon.id}`}
    >
      {/* Compact Header - Clickable if has link */}
      <div 
        className={`p-4 ${firstLink ? 'cursor-pointer hover:bg-white/50' : ''}`}
        onClick={() => {
          if (firstLink && !expanded) {
            window.open(firstLink, '_blank');
          }
        }}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-base font-heading font-bold tracking-tight text-foreground">
                {coupon.card_name}
              </h3>
              {firstLink && !expanded && (
                <svg className="w-4 h-4 text-brand-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Tag className="w-3 h-3" strokeWidth={1.5} />
                <span>{coupon.category}</span>
              </div>
              <div className="text-muted-foreground">•</div>
              <div className="text-muted-foreground">
                {coupon.entries?.length || 0} {coupon.entries?.length === 1 ? 'entry' : 'entries'}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-lg font-bold text-foreground">${totalAmount.toFixed(2)}</div>
              <div className="flex items-center gap-2 mt-1">
                {usedAmount > 0 && (
                  <div className="text-xs text-purple-600 font-medium">
                    ${usedAmount.toFixed(0)} used
                  </div>
                )}
                {unusedAmount > 0 && usedAmount > 0 && (
                  <div className="text-xs text-gray-400">•</div>
                )}
                {unusedAmount > 0 && (
                  <div className="text-xs text-gray-600 font-medium">
                    ${unusedAmount.toFixed(0)} left
                  </div>
                )}
              </div>
            </div>
            {mostUrgent && (
              <div className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusStyles[mostUrgent.status]}`}>
                {mostUrgent.label}
              </div>
            )}
          </div>
        </div>

        
        {/* Progress Bar */}
        {usedAmount > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium text-purple-700">
                {Math.round((usedAmount / totalAmount) * 100)}% redeemed
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${(usedAmount / totalAmount) * 100}%` }}
              ></div>
            </div>
          </div>
        )}
        
        {/* Quick Actions Row */}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-200">
          {firstLink && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                window.open(firstLink, '_blank');
              }}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-brand-700 bg-brand-100 hover:bg-brand-200 rounded-lg transition-colors"
              data-testid={`quick-link-${coupon.id}`}
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              Open Link
            </button>
          )}
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-white rounded-lg transition-colors"
            data-testid={`expand-coupon-${coupon.id}`}
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3 h-3" strokeWidth={2} />
                Hide Details
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" strokeWidth={2} />
                View Details
              </>
            )}
          </button>
          
          <div className="flex-1"></div>
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(coupon);
            }}
            className="p-1.5 hover:bg-white rounded-lg transition-colors"
            title="Edit Card"
          >
            <Edit className="w-3.5 h-3.5 text-gray-600" strokeWidth={1.5} />
          </button>
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(coupon.id);
            }}
            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
            title="Delete Card"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-600" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Expanded Entries */}
      {expanded && (
        <div className="border-t border-border/60 bg-gray-50/50">
          <div className="p-6 space-y-3">
            {coupon.entries && coupon.entries.length > 0 ? (
              coupon.entries.map((entry) => {
                const entryStatus = getExpiryStatus(entry.expiry_date);
                return (
                  <div
                    key={entry.id}
                    className={`p-4 rounded-lg border transition-all ${
                      entry.used 
                        ? 'bg-gray-50 border-gray-300 opacity-75' 
                        : 'bg-white border-border/60 hover:shadow-sm'
                    }`}
                    data-testid={`coupon-entry-${entry.id}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className={`text-sm font-medium ${entry.used ? 'line-through text-gray-500' : 'text-foreground'}`}>
                            {entry.description}
                          </p>
                          {entry.used && (
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full border border-green-300">
                              ✓ USED
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" strokeWidth={1.5} />
                            <span>{format(new Date(entry.expiry_date), 'MMM dd, yyyy')}</span>
                          </div>
                          <span>
                            ({entryStatus.days} {entryStatus.days === 1 ? 'day' : 'days'} {entryStatus.status === 'expired' ? 'ago' : 'left'})
                          </span>
                        </div>
                        {entry.used && entry.used_date && (
                          <div className="text-xs text-green-600 mt-1">
                            Redeemed on {format(new Date(entry.used_date), 'MMM dd, yyyy')}
                          </div>
                        )}
                        {entry.link && !entry.used && (
                          <a
                            href={entry.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-2 text-xs text-brand-500 hover:text-brand-900 hover:underline"
                            data-testid={`entry-link-${entry.id}`}
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                            Open Link
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-bold ${entry.used ? 'text-gray-400 line-through' : 'text-foreground'}`}>
                          ${entry.amount.toFixed(2)}
                        </span>
                        {!entry.used && (
                          <div className={`px-2 py-1 rounded-full text-xs font-bold uppercase border ${statusStyles[entryStatus.status]}`}>
                            {entryStatus.label}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button
                        onClick={() => onToggleUsed(coupon.id, entry.id)}
                        variant="outline"
                        size="sm"
                        className={`flex-1 rounded-lg text-xs ${
                          entry.used 
                            ? 'bg-gray-100 text-gray-700 hover:bg-gray-200' 
                            : 'bg-green-50 text-green-700 hover:bg-green-100 border-green-300'
                        }`}
                        data-testid={`toggle-used-${entry.id}`}
                      >
                        {entry.used ? (
                          <>
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Mark Unused
                          </>
                        ) : (
                          <>
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Mark as Used
                          </>
                        )}
                      </Button>
                      
                      {entry.link && !entry.used && (
                        <Button
                          onClick={() => window.open(entry.link, '_blank')}
                          variant="outline"
                          size="sm"
                          className="rounded-lg text-xs bg-brand-500 hover:bg-brand-600 text-white border-brand-500"
                          data-testid={`open-link-${entry.id}`}
                        >
                          <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                          Open
                        </Button>
                      )}
                      
                      <Button
                        onClick={() => onEditEntry(coupon, entry)}
                        variant="outline"
                        size="sm"
                        className="rounded-lg text-xs"
                        data-testid={`edit-entry-${entry.id}`}
                      >
                        <Edit className="w-3 h-3 mr-1" strokeWidth={1.5} />
                        Edit
                      </Button>
                      <Button
                        onClick={() => onDeleteEntry(coupon.id, entry.id)}
                        variant="outline"
                        size="sm"
                        className="rounded-lg text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                        data-testid={`delete-entry-${entry.id}`}
                      >
                        <Trash2 className="w-3 h-3 mr-1" strokeWidth={1.5} />
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-6 text-muted-foreground text-sm">
                No entries yet. Add your first entry below.
              </div>
            )}
            
            {/* Add Entry Button */}
            <Button
              onClick={() => onAddEntry(coupon)}
              variant="outline"
              className="w-full rounded-lg border-dashed border-2 hover:bg-brand-50 hover:border-brand-500"
              data-testid={`add-entry-${coupon.id}`}
            >
              <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
              Add New Entry
            </Button>
          </div>
        </div>
      )}

    </div>
  );
};

export default CouponCard;