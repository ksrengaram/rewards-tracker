import { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '../components/ui/button';
import { LogOut, Plus, Search, Filter } from 'lucide-react';
import { toast } from 'sonner';
import CouponCard from '../components/CouponCard';
import CouponModal from '../components/CouponModal';
import EntryModal from '../components/EntryModal';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

const Dashboard = ({ user, onLogout }) => {
  const [coupons, setCoupons] = useState([]);
  const [filteredCoupons, setFilteredCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [editingEntry, setEditingEntry] = useState(null);
  const [currentCoupon, setCurrentCoupon] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('expiry');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    fetchCoupons();
  }, []);

  useEffect(() => {
    filterAndSortCoupons();
  }, [coupons, searchQuery, sortBy, filterStatus]);

  const fetchCoupons = async () => {
    try {
      const response = await axios.get(`${API}/coupons`);
      setCoupons(response.data);
    } catch (error) {
      toast.error('Failed to fetch coupons');
    } finally {
      setLoading(false);
    }
  };

  const getExpiryStatus = (expiryDate) => {
    const now = new Date();
    const expiry = new Date(expiryDate);
    const daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

    if (daysUntilExpiry < 0) return 'expired';
    if (daysUntilExpiry <= 7) return 'urgent';
    if (daysUntilExpiry <= 30) return 'soon';
    return 'safe';
  };

  const filterAndSortCoupons = () => {
    let filtered = [...coupons];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(
        (coupon) =>
          coupon.card_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          coupon.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          coupon.category.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((coupon) => getExpiryStatus(coupon.expiry_date) === filterStatus);
    }

    // Sort
    filtered.sort((a, b) => {
      if (sortBy === 'expiry') {
        return new Date(a.expiry_date) - new Date(b.expiry_date);
      } else if (sortBy === 'cost') {
        return b.cost - a.cost;
      } else if (sortBy === 'name') {
        return a.card_name.localeCompare(b.card_name);
      }
      return 0;
    });

    setFilteredCoupons(filtered);
  };

  const handleAddCoupon = () => {
    setEditingCoupon(null);
    setShowModal(true);
  };

  const handleEditCoupon = (coupon) => {
    setEditingCoupon(coupon);
    setShowModal(true);
  };

  const handleDeleteCoupon = async (couponId) => {
    try {
      await axios.delete(`${API}/coupons/${couponId}`);
      setCoupons(coupons.filter((c) => c.id !== couponId));
      toast.success('Coupon deleted successfully');
    } catch (error) {
      toast.error('Failed to delete coupon');
    }
  };

  const handleSaveCoupon = async (couponData) => {
    try {
      if (editingCoupon) {
        const response = await axios.put(`${API}/coupons/${editingCoupon.id}`, couponData);
        setCoupons(coupons.map((c) => (c.id === editingCoupon.id ? response.data : c)));
        toast.success('Coupon updated successfully');
      } else {
        const response = await axios.post(`${API}/coupons`, couponData);
        setCoupons([...coupons, response.data]);
        toast.success('Coupon added successfully');
      }
      setShowModal(false);
    } catch (error) {
      toast.error('Failed to save coupon');
    }
  };

  const stats = {
    total: coupons.length,
    urgent: coupons.filter((c) => getExpiryStatus(c.expiry_date) === 'urgent').length,
    soon: coupons.filter((c) => getExpiryStatus(c.expiry_date) === 'soon').length,
    safe: coupons.filter((c) => getExpiryStatus(c.expiry_date) === 'safe').length,
    totalValue: coupons.reduce((sum, c) => sum + c.cost, 0)
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <header className="bg-white border-b border-border/60 sticky top-0 z-40">
        <div className="px-6 md:px-12 lg:px-24 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-heading font-bold tracking-tight text-foreground">
              My Coupons
            </h1>
            <p className="text-sm text-muted-foreground font-body">Welcome back, {user?.name}</p>
          </div>
          <Button
            onClick={onLogout}
            variant="ghost"
            className="hover:bg-accent hover:text-accent-foreground rounded-lg"
            data-testid="logout-button"
          >
            <LogOut className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Logout
          </Button>
        </div>
      </header>

      <div className="px-6 md:px-12 lg:px-24 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-white border border-border/60 shadow-sm rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Total</div>
            <div className="text-3xl font-heading font-bold tracking-tight">{stats.total}</div>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-red-700 mb-2">Urgent</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-red-700">{stats.urgent}</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-amber-700 mb-2">Soon</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-amber-700">{stats.soon}</div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-green-700 mb-2">Safe</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-green-700">{stats.safe}</div>
          </div>
          <div className="bg-brand-50 border border-brand-100 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-brand-900 mb-2">Value</div>
            <div className="text-2xl font-heading font-bold tracking-tight text-brand-900">
              ${stats.totalValue.toFixed(0)}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
            <Input
              placeholder="Search coupons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white border border-border/60 rounded-xl"
              data-testid="search-input"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full md:w-48 bg-white border border-border/60 rounded-xl" data-testid="filter-select">
              <Filter className="w-4 h-4 mr-2" strokeWidth={1.5} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="soon">Expiring Soon</SelectItem>
              <SelectItem value="safe">Safe</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-full md:w-48 bg-white border border-border/60 rounded-xl" data-testid="sort-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expiry">Sort by Expiry</SelectItem>
              <SelectItem value="cost">Sort by Cost</SelectItem>
              <SelectItem value="name">Sort by Name</SelectItem>
            </SelectContent>
          </Select>
          <Button
            onClick={handleAddCoupon}
            className="bg-brand-500 text-white rounded-full px-8 py-3 font-medium hover:bg-brand-900 transition-all duration-300 active:scale-95"
            data-testid="add-coupon-button"
          >
            <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Add Coupon
          </Button>
        </div>

        {/* Coupons Grid */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading coupons...</div>
        ) : filteredCoupons.length === 0 ? (
          <div className="text-center py-12">
            <div className="mb-4">
              <img
                src="https://images.unsplash.com/photo-1592840015316-0f1747257759?crop=entropy&cs=srgb&fm=jpg&q=85"
                alt="No coupons"
                className="w-64 h-64 object-cover rounded-xl mx-auto opacity-50"
              />
            </div>
            <p className="text-muted-foreground mb-4">No coupons found</p>
            <Button
              onClick={handleAddCoupon}
              className="bg-brand-500 text-white rounded-full px-8 py-3 font-medium hover:bg-brand-900 transition-all duration-300"
            >
              <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
              Add Your First Coupon
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCoupons.map((coupon) => (
              <CouponCard
                key={coupon.id}
                coupon={coupon}
                onEdit={handleEditCoupon}
                onDelete={handleDeleteCoupon}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <CouponModal
          coupon={editingCoupon}
          onClose={() => setShowModal(false)}
          onSave={handleSaveCoupon}
        />
      )}
    </div>
  );
};

export default Dashboard;