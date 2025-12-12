import { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '../components/ui/button';
import { LogOut, Plus, Search, Filter, CreditCard, RefreshCw, Link as LinkIcon, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';
import CouponCard from '../components/CouponCard';
import CouponModal from '../components/CouponModal';
import EntryModal from '../components/EntryModal';
import AmexOfferCard from '../components/AmexOfferCard';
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
  const [amexOffers, setAmexOffers] = useState([]);
  const [amexConnected, setAmexConnected] = useState(false);
  const [amexSyncing, setAmexSyncing] = useState(false);
  const [expandedCards, setExpandedCards] = useState({});

  useEffect(() => {
    fetchCoupons();
    checkAmexStatus();
    fetchAmexOffers();
  }, []);

  // Auto-expand all cards on load
  useEffect(() => {
    if (coupons.length > 0) {
      const initialExpanded = {};
      Object.keys(groupedCoupons).forEach(cardName => {
        initialExpanded[cardName] = true; // Start all expanded
      });
      setExpandedCards(initialExpanded);
    }
  }, [coupons]);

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
          coupon.credit_card_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          coupon.card_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          coupon.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          coupon.entries?.some(entry => 
            entry.description.toLowerCase().includes(searchQuery.toLowerCase())
          )
      );
    }

    // Status filter - check if any entry matches the status
    if (filterStatus !== 'all') {
      filtered = filtered.filter((coupon) => 
        coupon.entries?.some(entry => getExpiryStatus(entry.expiry_date) === filterStatus)
      );
    }

    // Sort by earliest expiry date or highest total amount
    filtered.sort((a, b) => {
      if (sortBy === 'expiry') {
        const aEarliest = a.entries?.length ? Math.min(...a.entries.map(e => new Date(e.expiry_date))) : Infinity;
        const bEarliest = b.entries?.length ? Math.min(...b.entries.map(e => new Date(e.expiry_date))) : Infinity;
        return aEarliest - bEarliest;
      } else if (sortBy === 'amount') {
        const aTotal = a.entries?.reduce((sum, e) => sum + e.amount, 0) || 0;
        const bTotal = b.entries?.reduce((sum, e) => sum + e.amount, 0) || 0;
        return bTotal - aTotal;
      } else if (sortBy === 'name') {
        return a.card_name.localeCompare(b.card_name);
      }
      return 0;
    });

    setFilteredCoupons(filtered);
  };

  // Group coupons by credit card
  const groupedCoupons = filteredCoupons.reduce((acc, coupon) => {
    const cardName = coupon.credit_card_name || 'Uncategorized';
    if (!acc[cardName]) {
      acc[cardName] = [];
    }
    acc[cardName].push(coupon);
    return acc;
  }, {});

  const toggleCardExpansion = (cardName) => {
    setExpandedCards(prev => ({
      ...prev,
      [cardName]: !prev[cardName]
    }));
  };

  const handleAddCoupon = (creditCardName = null) => {
    setEditingCoupon(null);
    setCurrentCoupon({ credit_card_name: creditCardName });
    setShowCouponModal(true);
  };

  const handleEditCoupon = (coupon) => {
    setEditingCoupon(coupon);
    setShowCouponModal(true);
  };

  const handleDeleteCoupon = async (couponId) => {
    try {
      await axios.delete(`${API}/coupons/${couponId}`);
      setCoupons(coupons.filter((c) => c.id !== couponId));
      toast.success('Card deleted successfully');
    } catch (error) {
      toast.error('Failed to delete card');
    }
  };

  const handleSaveCoupon = async (couponData) => {
    try {
      if (editingCoupon) {
        const response = await axios.put(`${API}/coupons/${editingCoupon.id}`, couponData);
        setCoupons(coupons.map((c) => (c.id === editingCoupon.id ? response.data : c)));
        toast.success('Card updated successfully');
      } else {
        const response = await axios.post(`${API}/coupons`, {
          ...couponData,
          entries: []
        });
        setCoupons([...coupons, response.data]);
        toast.success('Card created successfully! Now add entries.');
      }
      setShowCouponModal(false);
    } catch (error) {
      toast.error('Failed to save card');
    }
  };

  const handleAddEntry = (coupon) => {
    setCurrentCoupon(coupon);
    setEditingEntry(null);
    setShowEntryModal(true);
  };

  const handleEditEntry = (coupon, entry) => {
    setCurrentCoupon(coupon);
    setEditingEntry(entry);
    setShowEntryModal(true);
  };

  const handleDeleteEntry = async (couponId, entryId) => {
    try {
      await axios.delete(`${API}/coupons/${couponId}/entries/${entryId}`);
      setCoupons(coupons.map((c) => {
        if (c.id === couponId) {
          return {
            ...c,
            entries: c.entries.filter((e) => e.id !== entryId)
          };
        }
        return c;
      }));
      toast.success('Entry deleted successfully');
    } catch (error) {
      toast.error('Failed to delete entry');
    }
  };

  const handleToggleUsed = async (couponId, entryId) => {
    try {
      const response = await axios.patch(`${API}/coupons/${couponId}/entries/${entryId}/toggle-used`);
      setCoupons(coupons.map((c) => {
        if (c.id === couponId) {
          return {
            ...c,
            entries: c.entries.map((e) => (e.id === entryId ? response.data : e))
          };
        }
        return c;
      }));
      toast.success(response.data.used ? 'Marked as used ✓' : 'Marked as unused');
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleSaveEntry = async (entryData) => {
    try {
      if (editingEntry) {
        const response = await axios.put(
          `${API}/coupons/${currentCoupon.id}/entries/${editingEntry.id}`,
          entryData
        );
        setCoupons(coupons.map((c) => {
          if (c.id === currentCoupon.id) {
            return {
              ...c,
              entries: c.entries.map((e) => (e.id === editingEntry.id ? response.data : e))
            };
          }
          return c;
        }));
        toast.success('Entry updated successfully');
      } else {
        const response = await axios.post(`${API}/coupons/${currentCoupon.id}/entries`, entryData);
        setCoupons(coupons.map((c) => {
          if (c.id === currentCoupon.id) {
            return {
              ...c,
              entries: [...(c.entries || []), response.data]
            };
          }
          return c;
        }));
        toast.success('Entry added successfully');
      }
      setShowEntryModal(false);
    } catch (error) {
      toast.error('Failed to save entry');
    }
  };

  const checkAmexStatus = async () => {
    try {
      const response = await axios.get(`${API}/amex/status`);
      setAmexConnected(response.data.connected);
    } catch (error) {
      console.error('Failed to check Amex status');
    }
  };

  const fetchAmexOffers = async () => {
    try {
      const response = await axios.get(`${API}/amex/offers`);
      setAmexOffers(response.data);
    } catch (error) {
      console.error('Failed to fetch Amex offers');
    }
  };

  const handleConnectAmex = async () => {
    try {
      const response = await axios.get(`${API}/amex/connect`);
      window.location.href = response.data.authorization_url;
    } catch (error) {
      toast.error('Failed to connect Amex account');
    }
  };

  const handleSyncAmex = async () => {
    setAmexSyncing(true);
    try {
      await axios.post(`${API}/amex/sync`);
      await fetchAmexOffers();
      toast.success('Amex offers synced successfully');
    } catch (error) {
      toast.error('Failed to sync Amex offers');
    } finally {
      setAmexSyncing(false);
    }
  };

  const handleDisconnectAmex = async () => {
    try {
      await axios.post(`${API}/amex/disconnect`);
      setAmexConnected(false);
      setAmexOffers([]);
      toast.success('Amex account disconnected');
    } catch (error) {
      toast.error('Failed to disconnect Amex account');
    }
  };

  // Calculate stats from all entries across all coupons
  const allEntries = coupons.flatMap((c) => c.entries || []);
  const amexValue = amexOffers.reduce((sum, o) => sum + o.value, 0);
  
  // Calculate used value for current year
  const currentYear = new Date().getFullYear();
  const usedEntriesThisYear = allEntries.filter((e) => {
    if (!e.used || !e.used_date) return false;
    const usedDate = new Date(e.used_date);
    return usedDate.getFullYear() === currentYear;
  });
  const usedValueThisYear = usedEntriesThisYear.reduce((sum, e) => sum + e.amount, 0);
  
  const stats = {
    total: allEntries.length + amexOffers.length,
    urgent: allEntries.filter((e) => getExpiryStatus(e.expiry_date) === 'urgent').length,
    soon: allEntries.filter((e) => getExpiryStatus(e.expiry_date) === 'soon').length,
    safe: allEntries.filter((e) => getExpiryStatus(e.expiry_date) === 'safe').length,
    totalValue: allEntries.reduce((sum, e) => sum + e.amount, 0) + amexValue,
    usedValue: usedValueThisYear,
    usedCount: usedEntriesThisYear.length
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <header className="bg-white border-b border-border/60 sticky top-0 z-40">
        <div className="px-6 md:px-12 lg:px-24 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-heading font-bold tracking-tight text-foreground">
              My Rewards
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
        {/* Stats Grid - Clickable */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
          <button
            onClick={() => setFilterStatus('all')}
            className={`bg-white border-2 ${filterStatus === 'all' ? 'border-brand-500' : 'border-border/60'} shadow-sm rounded-xl p-6 text-left hover:shadow-md hover:border-brand-500 transition-all cursor-pointer`}
            data-testid="filter-all-button"
          >
            <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Total Entries</div>
            <div className="text-3xl font-heading font-bold tracking-tight">{stats.total}</div>
            <div className="text-xs text-muted-foreground mt-1">Click to show all</div>
          </button>
          
          <button
            onClick={() => setFilterStatus('urgent')}
            className={`bg-red-50 border-2 ${filterStatus === 'urgent' ? 'border-red-600' : 'border-red-200'} rounded-xl p-6 text-left hover:shadow-md hover:border-red-600 transition-all cursor-pointer`}
            data-testid="filter-urgent-button"
          >
            <div className="text-xs uppercase tracking-widest text-red-700 mb-2">Urgent</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-red-700">{stats.urgent}</div>
            <div className="text-xs text-red-600 mt-1">≤7 days left</div>
          </button>
          
          <button
            onClick={() => setFilterStatus('soon')}
            className={`bg-amber-50 border-2 ${filterStatus === 'soon' ? 'border-amber-600' : 'border-amber-200'} rounded-xl p-6 text-left hover:shadow-md hover:border-amber-600 transition-all cursor-pointer`}
            data-testid="filter-soon-button"
          >
            <div className="text-xs uppercase tracking-widest text-amber-700 mb-2">Soon</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-amber-700">{stats.soon}</div>
            <div className="text-xs text-amber-600 mt-1">8-30 days left</div>
          </button>
          
          <button
            onClick={() => setFilterStatus('safe')}
            className={`bg-green-50 border-2 ${filterStatus === 'safe' ? 'border-green-600' : 'border-green-200'} rounded-xl p-6 text-left hover:shadow-md hover:border-green-600 transition-all cursor-pointer`}
            data-testid="filter-safe-button"
          >
            <div className="text-xs uppercase tracking-widest text-green-700 mb-2">Safe</div>
            <div className="text-3xl font-heading font-bold tracking-tight text-green-700">{stats.safe}</div>
            <div className="text-xs text-green-600 mt-1">>30 days left</div>
          </button>
          
          <div className="bg-brand-50 border border-brand-100 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-brand-900 mb-2">Total Value</div>
            <div className="text-2xl font-heading font-bold tracking-tight text-brand-900">
              ${stats.totalValue.toFixed(0)}
            </div>
            <div className="text-xs text-brand-700 mt-1">All rewards</div>
          </div>
          
          <div className="bg-green-50 border-2 border-green-200 rounded-xl p-6">
            <div className="text-xs uppercase tracking-widest text-green-700 mb-2">Used in {new Date().getFullYear()}</div>
            <div className="text-2xl font-heading font-bold tracking-tight text-green-700">
              ${stats.usedValue.toFixed(0)}
            </div>
            <div className="text-xs text-green-600 mt-1">{stats.usedCount} redeemed</div>
          </div>
        </div>

        {/* Amex Connection Section */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center">
                <CreditCard className="w-8 h-8 text-white" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-xl font-heading font-bold text-foreground">American Express Benefits</h3>
                {amexConnected ? (
                  <p className="text-sm text-muted-foreground">
                    Connected • {amexOffers.length} benefits synced
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Connect your Amex Platinum to auto-sync card benefits
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {amexConnected ? (
                <>
                  <Button
                    onClick={handleSyncAmex}
                    disabled={amexSyncing}
                    variant="outline"
                    className="bg-white"
                    data-testid="sync-amex-button"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" strokeWidth={1.5} />
                    {amexSyncing ? 'Syncing...' : 'Sync Now'}
                  </Button>
                  <Button
                    onClick={handleDisconnectAmex}
                    variant="outline"
                    className="bg-white text-red-600 hover:bg-red-50"
                  >
                    Disconnect
                  </Button>
                </>
              ) : (
                <Button
                  onClick={handleConnectAmex}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                  data-testid="connect-amex-button"
                >
                  <LinkIcon className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Connect Amex
                </Button>
              )}
            </div>
          </div>
          
          {/* Test Email Reminder Button */}
          <div className="mt-4 pt-4 border-t border-blue-200">
            <Button
              onClick={async () => {
                try {
                  const response = await axios.post(`${API}/reminders/send-now`);
                  toast.success(`Email reminder sent! ${response.data.count} expiring coupons`);
                } catch (error) {
                  toast.error('Failed to send reminder');
                }
              }}
              variant="outline"
              size="sm"
              className="bg-white"
            >
              📧 Send Expiring Coupons Email Now
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
              Sends reminder to admin for coupons expiring within 30 days
            </p>
          </div>
        </div>

        {/* Amex Offers Grid */}
        {amexConnected && amexOffers.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-heading font-bold tracking-tight mb-4">Amex Platinum Benefits</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {amexOffers.map((offer) => (
                <AmexOfferCard key={offer.amex_offer_id} offer={offer} />
              ))}
            </div>
          </div>
        )}

        {/* Manual Rewards Section */}
        <div className="mb-4">
          <h2 className="text-2xl font-heading font-bold tracking-tight">My Reward Cards</h2>
          <p className="text-sm text-muted-foreground">Manually track rewards from all your cards</p>
        </div>

        {/* Controls */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
            <Input
              placeholder="Search cards or entries..."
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
              <SelectItem value="amount">Sort by Amount</SelectItem>
              <SelectItem value="name">Sort by Name</SelectItem>
            </SelectContent>
          </Select>
          <Button
            onClick={handleAddCoupon}
            className="bg-brand-500 text-white rounded-full px-8 py-3 font-medium hover:bg-brand-900 transition-all duration-300 active:scale-95"
            data-testid="add-coupon-button"
          >
            <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Add Benefit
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
            <p className="text-muted-foreground mb-4">No rewards found</p>
            <Button
              onClick={handleAddCoupon}
              className="bg-brand-500 text-white rounded-full px-8 py-3 font-medium hover:bg-brand-900 transition-all duration-300"
            >
              <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
              Add Your First Benefit
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedCoupons).map(([creditCardName, cardCoupons]) => {
              const isExpanded = expandedCards[creditCardName] !== false;
              const totalValue = cardCoupons.reduce((sum, c) => sum + (c.entries?.reduce((s, e) => s + e.amount, 0) || 0), 0);
              const usedValue = cardCoupons.reduce((sum, c) => {
                const used = c.entries?.filter(e => e.used).reduce((s, e) => s + e.amount, 0) || 0;
                return sum + used;
              }, 0);
              const remainingValue = totalValue - usedValue;
              
              return (
                <div key={creditCardName} className="bg-white border-2 border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all">
                  {/* Credit Card Header - Clickable */}
                  <div className="flex items-stretch">
                    <button
                      onClick={() => toggleCardExpansion(creditCardName)}
                      className="flex-1 flex items-center gap-3 p-6 hover:bg-gray-50 transition-colors"
                      data-testid={`toggle-card-${creditCardName}`}
                    >
                      <div className="w-12 h-12 bg-brand-500 rounded-lg flex items-center justify-center flex-shrink-0">
                        <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                        </svg>
                      </div>
                      <div className="flex-1 text-left">
                        <h3 className="text-xl font-heading font-bold tracking-tight text-foreground mb-1">
                          {creditCardName}
                        </h3>
                        <div className="flex items-center gap-3 text-sm">
                          <span className="text-muted-foreground">{cardCoupons.length} {cardCoupons.length === 1 ? 'benefit' : 'benefits'}</span>
                          <span className="text-muted-foreground">•</span>
                          <span className="font-semibold text-foreground">${totalValue.toFixed(0)} total</span>
                          {usedValue > 0 && (
                            <>
                              <span className="text-muted-foreground">•</span>
                              <span className="text-green-600 font-medium">${usedValue.toFixed(0)} used</span>
                            </>
                          )}
                          {remainingValue > 0 && usedValue > 0 && (
                            <>
                              <span className="text-muted-foreground">•</span>
                              <span className="text-blue-600 font-bold">${remainingValue.toFixed(0)} remaining</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <svg 
                          className={`w-6 h-6 text-gray-600 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none" 
                          stroke="currentColor" 
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </button>
                    
                    {/* Add Benefit Button */}
                    <div className="border-l border-gray-200 flex items-center">
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddCoupon(creditCardName);
                        }}
                        className="h-full px-6 bg-brand-500 text-white hover:bg-brand-600 rounded-none transition-colors"
                        data-testid={`add-benefit-${creditCardName}`}
                      >
                        <Plus className="w-5 h-5 mr-2" strokeWidth={2} />
                        Add Benefit
                      </Button>
                    </div>
                  </div>
                  
                  {/* Benefits Grid - Collapsible */}
                  <div 
                    className={`overflow-hidden transition-all duration-300 ${
                      isExpanded ? 'max-h-[10000px] opacity-100' : 'max-h-0 opacity-0'
                    }`}
                  >
                    <div className="px-6 pb-6 pt-2 border-t border-gray-200">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {cardCoupons.map((coupon) => (
                          <CouponCard
                            key={coupon.id}
                            coupon={coupon}
                            onEdit={handleEditCoupon}
                            onDelete={handleDeleteCoupon}
                            onAddEntry={handleAddEntry}
                            onEditEntry={handleEditEntry}
                            onDeleteEntry={handleDeleteEntry}
                            onToggleUsed={handleToggleUsed}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCouponModal && (
        <CouponModal
          coupon={editingCoupon || currentCoupon}
          onClose={() => {
            setShowCouponModal(false);
            setCurrentCoupon(null);
          }}
          onSave={handleSaveCoupon}
        />
      )}

      {showEntryModal && (
        <EntryModal
          coupon={currentCoupon}
          entry={editingEntry}
          onClose={() => setShowEntryModal(false)}
          onSave={handleSaveEntry}
        />
      )}
    </div>
  );
};

export default Dashboard;
