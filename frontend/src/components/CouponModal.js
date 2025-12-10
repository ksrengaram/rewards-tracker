import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

const CouponModal = ({ coupon, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    card_name: '',
    description: '',
    expiry_date: '',
    cost: '',
    category: '',
    usage_limits: '',
    terms: ''
  });

  useEffect(() => {
    if (coupon) {
      setFormData({
        card_name: coupon.card_name,
        description: coupon.description,
        expiry_date: coupon.expiry_date.split('T')[0],
        cost: coupon.cost.toString(),
        category: coupon.category,
        usage_limits: coupon.usage_limits || '',
        terms: coupon.terms || ''
      });
    }
  }, [coupon]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...formData,
      cost: parseFloat(formData.cost),
      expiry_date: new Date(formData.expiry_date).toISOString()
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-border/60 px-8 py-6 flex items-center justify-between">
          <h2 className="text-2xl font-heading font-bold tracking-tight">
            {coupon ? 'Edit Coupon' : 'Add New Coupon'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            data-testid="close-modal-button"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-8 py-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="card_name" className="text-xs uppercase tracking-widest text-muted-foreground">
                Card Name *
              </Label>
              <Input
                id="card_name"
                value={formData.card_name}
                onChange={(e) => setFormData({ ...formData, card_name: e.target.value })}
                required
                className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
                placeholder="e.g., Chase Sapphire"
                data-testid="modal-card-name-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category" className="text-xs uppercase tracking-widest text-muted-foreground">
                Category *
              </Label>
              <Input
                id="category"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                required
                className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
                placeholder="e.g., Travel, Cashback"
                data-testid="modal-category-input"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-xs uppercase tracking-widest text-muted-foreground">
              Description *
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              className="min-h-[80px] bg-white border border-border/60 rounded-xl"
              placeholder="Describe your coupon..."
              data-testid="modal-description-input"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="expiry_date" className="text-xs uppercase tracking-widest text-muted-foreground">
                Expiry Date *
              </Label>
              <Input
                id="expiry_date"
                type="date"
                value={formData.expiry_date}
                onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                required
                className="bg-white border border-border/60 rounded-xl"
                data-testid="modal-expiry-date-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="cost" className="text-xs uppercase tracking-widest text-muted-foreground">
                Value ($) *
              </Label>
              <Input
                id="cost"
                type="number"
                step="0.01"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                required
                className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
                placeholder="0.00"
                data-testid="modal-cost-input"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="usage_limits" className="text-xs uppercase tracking-widest text-muted-foreground">
              Usage Limits
            </Label>
            <Input
              id="usage_limits"
              value={formData.usage_limits}
              onChange={(e) => setFormData({ ...formData, usage_limits: e.target.value })}
              className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
              placeholder="e.g., One time use, Maximum 3 times per month"
              data-testid="modal-usage-limits-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="terms" className="text-xs uppercase tracking-widest text-muted-foreground">
              Terms & Conditions
            </Label>
            <Textarea
              id="terms"
              value={formData.terms}
              onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
              className="min-h-[80px] bg-white border border-border/60 rounded-xl"
              placeholder="Any terms and conditions..."
              data-testid="modal-terms-input"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="flex-1 rounded-full"
              data-testid="modal-cancel-button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-brand-500 text-white rounded-full hover:bg-brand-900 transition-all duration-300 active:scale-95"
              data-testid="modal-save-button"
            >
              {coupon ? 'Update Coupon' : 'Add Coupon'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CouponModal;