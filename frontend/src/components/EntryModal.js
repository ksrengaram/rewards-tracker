import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

const EntryModal = ({ coupon, entry, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    description: '',
    expiry_date: '',
    amount: '',
    link: '',
    used: false
  });

  useEffect(() => {
    if (entry) {
      setFormData({
        description: entry.description,
        expiry_date: entry.expiry_date.split('T')[0],
        amount: entry.amount.toString(),
        link: entry.link || '',
        used: entry.used || false
      });
    }
  }, [entry]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...formData,
      amount: parseFloat(formData.amount),
      expiry_date: new Date(formData.expiry_date).toISOString()
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
        {/* Header */}
        <div className="bg-white border-b border-border/60 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-heading font-bold tracking-tight">
              {entry ? 'Edit Entry' : 'Add New Entry'}
            </h2>
            <p className="text-sm text-muted-foreground">{coupon?.card_name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            data-testid="close-entry-modal-button"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="description" className="text-xs uppercase tracking-widest text-muted-foreground">
              Description *
            </Label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
              placeholder="e.g., Sign-up bonus, Travel credit"
              data-testid="entry-description-input"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="link" className="text-xs uppercase tracking-widest text-muted-foreground">
              Link (Optional)
            </Label>
            <Input
              id="link"
              type="url"
              value={formData.link}
              onChange={(e) => setFormData({ ...formData, link: e.target.value })}
              className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
              placeholder="https://example.com/redeem"
              data-testid="entry-link-input"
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
                data-testid="entry-expiry-date-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount" className="text-xs uppercase tracking-widest text-muted-foreground">
                Amount ($) *
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                className="bg-transparent border-b border-input rounded-none px-0 focus-visible:ring-0 focus-visible:border-brand-500"
                placeholder="0.00"
                data-testid="entry-amount-input"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="flex-1 rounded-full"
              data-testid="entry-modal-cancel-button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-brand-500 text-white rounded-full hover:bg-brand-900 transition-all duration-300 active:scale-95"
              data-testid="entry-modal-save-button"
            >
              {entry ? 'Update Entry' : 'Add Entry'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EntryModal;