import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

const CouponModal = ({ coupon, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    credit_card_name: '',
    card_name: '',
    category: '',
    usage_limits: '',
    terms: ''
  });

  useEffect(() => {
    if (coupon) {
      setFormData({
        credit_card_name: coupon.credit_card_name || '',
        card_name: coupon.card_name,
        category: coupon.category,
        usage_limits: coupon.usage_limits || '',
        terms: coupon.terms || ''
      });
    }
  }, [coupon]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-border/60 px-8 py-6 flex items-center justify-between">
          <h2 className="text-2xl font-heading font-bold tracking-tight">
            {coupon ? 'Edit Card' : 'Add New Card'}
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
          <div className="space-y-2">
            <Label htmlFor="credit_card_name" className="text-xs uppercase tracking-widest text-muted-foreground">
              Credit Card *
            </Label>
            <Input
              id="credit_card_name"
              value={formData.credit_card_name}
              onChange={(e) => setFormData({ ...formData, credit_card_name: e.target.value })}
              required
              className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
              placeholder="e.g., Amex Platinum, Chase Sapphire Reserve"
              data-testid="modal-credit-card-name-input"
            />
            <p className="text-xs text-muted-foreground">Group rewards under the same credit card</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="card_name" className="text-xs uppercase tracking-widest text-muted-foreground">
                Benefit Name *
              </Label>
              <Input
                id="card_name"
                value={formData.card_name}
                onChange={(e) => setFormData({ ...formData, card_name: e.target.value })}
                required
                className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
                placeholder="e.g., Travel Credits, Dining Rewards"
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
                placeholder="e.g., Travel, Cashback, Dining"
                data-testid="modal-category-input"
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

          {!coupon && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Tip:</strong> Group all benefits from the same credit card together. For example, all "Amex Platinum" benefits (Travel Credits, Uber Cash, etc.) should have "Amex Platinum" as the credit card name.
              </p>
            </div>
          )}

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
              {coupon ? 'Update Benefit' : 'Create Benefit'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CouponModal;