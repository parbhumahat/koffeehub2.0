import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  doc, 
  updateDoc, 
  addDoc, 
  deleteDoc, 
  setDoc,
  getDocs,
  getDoc
} from 'firebase/firestore';
import { db, clearAndResetDatabase } from '../firebase';
import { MenuItem, Category, Table, Order, OrderStatus, OrderType, PaymentMethod, PaymentStatus } from '../types';
import { 
  Coffee, 
  Trash2, 
  Edit3, 
  Plus, 
  TrendingUp, 
  ShoppingBag, 
  Check, 
  X, 
  CheckSquare, 
  Users, 
  LogOut, 
  FileText, 
  AlertCircle, 
  Activity, 
  Clock, 
  Search, 
  Filter, 
  Moon, 
  Sun, 
  Printer, 
  Volume2, 
  VolumeX, 
  ChefHat, 
  Clipboard, 
  Grid,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  QrCode,
  CupSoda,
  Cookie,
  Utensils,
  Cake,
  Truck,
  Store,
  CreditCard,
  Copy,
  Package,
  PlusCircle,
  GlassWater,
  CakeSlice
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Pre-defined food images for admin selection
const PRESET_IMAGES = [
  { name: 'Latte / Cortado', url: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?auto=format&fit=crop&q=80&w=600' },
  { name: 'Espresso', url: 'https://images.unsplash.com/photo-1510972527409-cef190317412?auto=format&fit=crop&q=80&w=600' },
  { name: 'Masala Tea', url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=600' },
  { name: 'Momo Dumplings', url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&q=80&w=600' },
  { name: 'Jhol Momo', url: 'https://images.unsplash.com/photo-1625220194771-7ebedd0b4a1c?auto=format&fit=crop&q=80&w=600' },
  { name: 'Club Sandwich', url: 'https://images.unsplash.com/photo-1567234669003-dce7a7a88821?auto=format&fit=crop&q=80&w=600' },
  { name: 'French Fries', url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=600' },
  { name: 'Cheesecake', url: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&q=80&w=600' },
  { name: 'Lava Cake', url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=600' },
  { name: 'Cold Beverage', url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=600' },
];

interface AdminUser {
  username: string;
  role: 'Super Admin' | 'Kitchen Staff' | 'Receptionist';
  permissions: Array<'orders' | 'menu' | 'tables' | 'reports'>;
}

const ADMIN_USERS: AdminUser[] = [
  { username: 'admin', role: 'Super Admin', permissions: ['orders', 'menu', 'tables', 'reports'] },
  { username: 'kitchen', role: 'Kitchen Staff', permissions: ['orders'] },
  { username: 'reception', role: 'Receptionist', permissions: ['orders', 'tables', 'reports'] },
];

export default function AdminPanel({ onNavigateToMenu }: { onNavigateToMenu: () => void }) {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('admin_logged_in') === 'true';
  });
  
  const [activeUser, setActiveUser] = useState<AdminUser | null>(() => {
    const savedUser = sessionStorage.getItem('admin_user_data');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');

  // Active Menu Mode / Navigation
  const [activeTab, setActiveTab] = useState<'orders' | 'menu' | 'tables' | 'reports'>('orders');
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Sound state
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Firestore Data State
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<Table[]>([]);

  // Sub-states & Modals
  const [selectedOrderForSlip, setSelectedOrderForSlip] = useState<Order | null>(null);
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'Completed' | 'Cancelled'>('active');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [billingSearchQuery, setBillingSearchQuery] = useState<string>('');

  // Menu Item Editor Modal
  const [isMenuModalOpen, setIsMenuModalOpen] = useState<boolean>(false);
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null);
  const [menuItemForm, setMenuItemForm] = useState({
    name: '',
    description: '',
    price: 0,
    categoryId: 'coffee',
    image: PRESET_IMAGES[0].url,
    isAvailable: true,
    prepTime: 5,
    stockQuantity: 25,
  });

  // Category Editor Modal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newCategoryIcon, setNewCategoryIcon] = useState<string>('Coffee');

  // Table Generator Modal
  const [isTableModalOpen, setIsTableModalOpen] = useState<boolean>(false);
  const [newTableName, setNewTableName] = useState<string>('');

  // Track old orders count to play chime
  const prevOrdersCount = useRef<number>(0);

  // Sound chime function using Web Audio API (cross-platform, 100% reliable offline synth)
  const playNotificationSound = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      // Chime note 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      gain1.gain.setValueAtTime(0.3, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.45);

      // Chime note 2 (slightly offset)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15); // E5
      gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.55);
      osc2.start(ctx.currentTime + 0.15);
      osc2.stop(ctx.currentTime + 0.6);
    } catch (e) {
      console.log('AudioContext play error: ', e);
    }
  };

  // Dark Mode toggling effect
  useEffect(() => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('admin_dark_mode', 'true');
  }, []);

  // Load Admin Data & Real-time Listeners
  useEffect(() => {
    if (!isAuthenticated) return;

    // Listen to orders
    const qOrders = query(collection(db, 'orders'));
    const unsubscribeOrders = onSnapshot(qOrders, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Order);
      });
      // Sort orders descending
      const sorted = list.sort((a, b) => b.createdAt - a.createdAt);

      // Play sound only on a NEW order (not updates)
      const pendingCount = sorted.filter(o => o.status === 'Pending').length;
      const prevPendingCount = orders.filter(o => o.status === 'Pending').length;
      
      if (pendingCount > prevPendingCount && orders.length > 0) {
        playNotificationSound();
      }

      setOrders(sorted);
    });

    // Listen to categories
    const qCategories = query(collection(db, 'categories'));
    const unsubscribeCategories = onSnapshot(qCategories, (snapshot) => {
      const list: Category[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Category);
      });
      setCategories(list);
    });

    // Listen to menu items
    const qMenuItems = query(collection(db, 'menuItems'));
    const unsubscribeMenuItems = onSnapshot(qMenuItems, (snapshot) => {
      const list: MenuItem[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as MenuItem);
      });
      setMenuItems(list);
    });

    // Listen to tables
    const qTables = query(collection(db, 'tables'));
    const unsubscribeTables = onSnapshot(qTables, (snapshot) => {
      const list: Table[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Table);
      });
      setTables(list.sort((a, b) => a.name.localeCompare(b.name)));
    });

    return () => {
      unsubscribeOrders();
      unsubscribeCategories();
      unsubscribeMenuItems();
      unsubscribeTables();
    };
  }, [isAuthenticated, orders.length]);

  // Login Handler with Role Assignments
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedUser = ADMIN_USERS.find(
      u => u.username === username.toLowerCase().trim() && password === 'admincafe'
    );

    if (matchedUser) {
      setIsAuthenticated(true);
      setActiveUser(matchedUser);
      sessionStorage.setItem('admin_logged_in', 'true');
      sessionStorage.setItem('admin_user_data', JSON.stringify(matchedUser));
      setAuthError('');
      
      // Auto routing based on permissions
      if (matchedUser.role === 'Kitchen Staff') {
        setActiveTab('orders');
      } else {
        setActiveTab('orders');
      }
    } else {
      setAuthError('Invalid credentials. Please enter a valid username and password.');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setActiveUser(null);
    sessionStorage.removeItem('admin_logged_in');
    sessionStorage.removeItem('admin_user_data');
  };

  // Check if active role has permission
  const hasPermission = (tab: 'orders' | 'menu' | 'tables' | 'reports') => {
    if (!activeUser) return false;
    return activeUser.permissions.includes(tab);
  };

  // Order Operations
  const handleUpdateOrderStatus = async (orderId: string, newStatus: OrderStatus) => {
    try {
      const docRef = doc(db, 'orders', orderId);
      await updateDoc(docRef, { status: newStatus });
    } catch (e) {
      console.error('Error updating order: ', e);
    }
  };

  // Mark Order as Paid manually at Counter
  const handleMarkAsPaid = async (orderId: string) => {
    try {
      const docRef = doc(db, 'orders', orderId);
      await updateDoc(docRef, { paymentStatus: 'Paid' as PaymentStatus });
    } catch (e) {
      console.error(e);
    }
  };

  // Add/Edit Menu Item Actions
  const handleOpenAddMenuItem = () => {
    setEditingMenuItem(null);
    setMenuItemForm({
      name: '',
      description: '',
      price: 0,
      categoryId: categories[0]?.id || 'coffee',
      image: PRESET_IMAGES[0].url,
      isAvailable: true,
      prepTime: 5,
      stockQuantity: 25,
    });
    setIsMenuModalOpen(true);
  };

  const handleOpenEditMenuItem = (item: MenuItem) => {
    setEditingMenuItem(item);
    setMenuItemForm({
      name: item.name,
      description: item.description,
      price: item.price,
      categoryId: item.categoryId,
      image: item.image,
      isAvailable: item.isAvailable,
      prepTime: item.prepTime || 5,
      stockQuantity: item.stockQuantity !== undefined ? item.stockQuantity : 25,
    });
    setIsMenuModalOpen(true);
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuItemForm.name || menuItemForm.price <= 0) return;

    try {
      if (editingMenuItem) {
        // Edit existing
        const docRef = doc(db, 'menuItems', editingMenuItem.id);
        await updateDoc(docRef, { ...menuItemForm });
      } else {
        // Add new
        const newId = 'm-' + Date.now();
        await setDoc(doc(db, 'menuItems', newId), {
          id: newId,
          ...menuItemForm,
        });
      }
      setIsMenuModalOpen(false);
    } catch (error) {
      console.error('Error saving menu item:', error);
    }
  };

  // Quick Restock helper
  const handleQuickRestock = async (item: MenuItem) => {
    try {
      const docRef = doc(db, 'menuItems', item.id);
      const currentStock = item.stockQuantity || 0;
      await updateDoc(docRef, { 
        stockQuantity: currentStock + 50,
        isAvailable: true 
      });
    } catch (e) {
      console.error("Restock failed: ", e);
    }
  };

  const handleDeleteMenuItem = async (id: string) => {
    if (confirm('Are you sure you want to delete this menu item?')) {
      try {
        await deleteDoc(doc(db, 'menuItems', id));
      } catch (e) {
        console.error('Error deleting item: ', e);
      }
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    try {
      const docRef = doc(db, 'menuItems', item.id);
      await updateDoc(docRef, { isAvailable: !item.isAvailable });
    } catch (e) {
      console.error(e);
    }
  };

  // Add Table Action
  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableName) return;

    try {
      const id = 't-' + Date.now();
      const qrUrl = `${window.location.origin}${window.location.pathname}?table=${id}`;
      await setDoc(doc(db, 'tables', id), {
        id,
        name: newTableName,
        qrUrl,
        createdAt: Date.now()
      });
      setNewTableName('');
      setIsTableModalOpen(false);
    } catch (error) {
      console.error('Error adding table: ', error);
    }
  };

  const handleDeleteTable = async (id: string) => {
    if (confirm('Deleting this table will disable its active QR orders. Proceed?')) {
      try {
        await deleteDoc(doc(db, 'tables', id));
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Category Actions
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName) return;

    try {
      const id = newCategoryName.toLowerCase().replace(/\s+/g, '-');
      await setDoc(doc(db, 'categories', id), {
        id,
        name: newCategoryName,
        icon: newCategoryIcon,
      });
      setNewCategoryName('');
      setIsCategoryModalOpen(false);
    } catch (error) {
      console.error('Error adding category:', error);
    }
  };

  // Sales Calculations for Reports
  const getSalesSummary = () => {
    const today = new Date().toDateString();
    
    // Total numbers
    const completedOrders = orders.filter(o => o.status === 'Completed');
    const totalSales = completedOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);
    const activeOrdersCount = orders.filter(o => ['Pending', 'Accepted', 'Preparing', 'Ready'].includes(o.status)).length;
    
    // Today's summary
    const todayCompleted = completedOrders.filter(o => new Date(o.createdAt).toDateString() === today);
    const todaySales = todayCompleted.reduce((acc, curr) => acc + curr.totalAmount, 0);

    // Grouping counts of Order Types
    const deliveryOrdersCount = completedOrders.filter(o => o.orderType === 'Delivery').length;
    const tableOrdersCount = completedOrders.filter(o => o.orderType === 'Table').length;
    const pickupOrdersCount = completedOrders.filter(o => o.orderType === 'Pickup').length;

    // Calculate Popular Items
    const itemMap: Record<string, { name: string; count: number; sales: number }> = {};
    completedOrders.forEach(order => {
      order.items.forEach(item => {
        if (!itemMap[item.menuItemId]) {
          itemMap[item.menuItemId] = { name: item.name, count: 0, sales: 0 };
        }
        itemMap[item.menuItemId].count += item.quantity;
        itemMap[item.menuItemId].sales += item.price * item.quantity;
      });
    });

    const popularItems = Object.values(itemMap).sort((a, b) => b.count - a.count).slice(0, 5);

    return {
      totalSales,
      todaySales,
      completedOrdersCount: completedOrders.length,
      todayCompletedCount: todayCompleted.length,
      activeOrdersCount,
      popularItems,
      typeDistribution: {
        table: tableOrdersCount,
        delivery: deliveryOrdersCount,
        pickup: pickupOrdersCount
      }
    };
  };

  const summary = getSalesSummary();

  // Print slip helper
  const handlePrintSlip = (order: Order) => {
    setSelectedOrderForSlip(order);
    setTimeout(() => {
      window.print();
    }, 200);
  };

  // Filter orders by tab group, dropdown status, and order type
  const getFilteredOrders = () => {
    return orders.filter(order => {
      // 1. Tab grouping filter
      let matchesGroup = false;
      if (orderFilter === 'all') {
        matchesGroup = true;
      } else if (orderFilter === 'active') {
        matchesGroup = ['Pending', 'Accepted', 'Preparing', 'Ready'].includes(order.status);
      } else {
        matchesGroup = order.status === orderFilter;
      }

      // 2. Secondary dropdown filter
      const matchesDropdown = statusFilter === 'all' || order.status === statusFilter;

      // 3. Order Type filter (Table, Delivery, Pickup)
      const matchesType = typeFilter === 'all' || order.orderType === typeFilter;

      return matchesGroup && matchesDropdown && matchesType;
    });
  };

  const filteredOrders = getFilteredOrders();

  // Low Stock Items Selector
  const lowStockItems = menuItems.filter(item => (item.stockQuantity !== undefined && item.stockQuantity <= 5));

  // If not authenticated, render login page
  if (!isAuthenticated) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${darkMode ? 'bg-stone-950 text-stone-100' : 'bg-stone-50 text-stone-900'}`}>
        <div className={`w-full max-w-md p-8 rounded-3xl shadow-xl border transition ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'}`}>
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-amber-800 text-white rounded-2xl mx-auto flex items-center justify-center mb-3.5 shadow-lg shadow-amber-950/20">
              <Coffee className="w-8 h-8" />
            </div>
            <h1 className="font-serif text-2xl font-bold tracking-tight">Koffee Hub Sunwal</h1>
            <p className="text-xs text-stone-500 mt-1 uppercase tracking-widest font-bold">Staff Administration Portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider block mb-1 text-stone-500">System Username</label>
              <input 
                type="text" 
                required
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full text-xs px-4 py-3 rounded-2xl border outline-none focus:ring-2 focus:ring-amber-800 transition ${
                  darkMode ? 'bg-stone-800 border-stone-700 text-white' : 'bg-stone-50 border-stone-200'
                }`}
              />
            </div>
            
            <div>
              <label className="text-xs font-bold uppercase tracking-wider block mb-1 text-stone-500">Gateway Password</label>
              <input 
                type="password" 
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full text-xs px-4 py-3 rounded-2xl border outline-none focus:ring-2 focus:ring-amber-800 transition ${
                  darkMode ? 'bg-stone-800 border-stone-700 text-white' : 'bg-stone-50 border-stone-200'
                }`}
              />
            </div>

            {authError && (
              <div className="text-xs font-medium text-red-500 flex items-center gap-1.5 pt-1">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-amber-800 hover:bg-amber-900 text-white font-bold py-3.5 px-4 rounded-2xl transition shadow-md shadow-amber-950/10 active:scale-95 text-xs"
            >
              Authenticate & Enter
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-stone-100 dark:border-stone-800 text-center">
            <button 
              onClick={onNavigateToMenu}
              className="text-xs text-amber-800 dark:text-amber-400 hover:underline"
            >
              ← Back to Customer Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated State Layout
  return (
    <div id="admin_viewport" className={`min-h-screen flex flex-col transition-colors duration-300 ${darkMode ? 'bg-stone-950 text-stone-100' : 'bg-stone-50 text-stone-900'}`}>
      
      {/* 1. PHYSICAL PRINTER css INVOICE WRAPPER (Hidden on Screen, visible on browser Print) */}
      <div className="hidden print:block p-8 bg-white text-black font-mono max-w-xs mx-auto text-left" style={{ fontSize: '11px', lineHeight: '1.4' }}>
        {selectedOrderForSlip && (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <h2 className="text-sm font-bold">KOFFEE HUB SUNWAL</h2>
              <p className="text-[9px]">Sunwal Chowk, Nawalparasi, Nepal</p>
              <p className="text-[9px] font-bold">PAN: 601239851 • 078-570123</p>
              <p className="text-[9px] border-y border-black py-0.5 uppercase tracking-widest font-bold font-sans mt-2">
                Order Delivery Receipt
              </p>
            </div>
            
            <div className="space-y-0.5 font-mono text-[10px]">
              <p>Invoice No: {selectedOrderForSlip.invoiceNumber || `KH-TX-${selectedOrderForSlip.id.toUpperCase().slice(-5)}`}</p>
              <p>Date: {new Date(selectedOrderForSlip.createdAt).toLocaleString()}</p>
              <p>Order Type: <span className="font-bold">{selectedOrderForSlip.orderType}</span></p>
              {selectedOrderForSlip.tableName && <p className="font-bold">Table ID: {selectedOrderForSlip.tableName}</p>}
              <p>Customer: {selectedOrderForSlip.customerName || 'Valued Guest'}</p>
              
              {selectedOrderForSlip.deliveryDetails && (
                <div className="border-t border-black/35 mt-1 pt-1 text-[9px] space-y-0.5">
                  <p className="font-bold">Delivery Address:</p>
                  <p>{selectedOrderForSlip.deliveryDetails.address}</p>
                  <p>Landmark: {selectedOrderForSlip.deliveryDetails.location}</p>
                  <p>Phone: {selectedOrderForSlip.deliveryDetails.phone}</p>
                </div>
              )}
              {selectedOrderForSlip.pickupDetails && (
                <div className="border-t border-black/35 mt-1 pt-1 text-[9px]">
                  <p className="font-bold">Pickup Scheduled: {selectedOrderForSlip.pickupDetails.pickupTime}</p>
                </div>
              )}
            </div>

            {/* Itemized Table */}
            <table className="w-full text-left font-mono text-[10px] border-t border-b border-black border-dashed py-1.5">
              <thead>
                <tr className="border-b border-black text-stone-500 text-[9px]">
                  <th className="py-1">Description</th>
                  <th className="py-1 text-center">Qty</th>
                  <th className="py-1 text-right">Price</th>
                </tr>
              </thead>
              <tbody>
                {selectedOrderForSlip.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1">{item.name}</td>
                    <td className="py-1 text-center">{item.quantity}</td>
                    <td className="py-1 text-right">Rs. {item.price * item.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* pricing details */}
            <div className="space-y-1 font-mono text-[10px] pt-1">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>Rs. {selectedOrderForSlip.subtotal || selectedOrderForSlip.totalAmount}</span>
              </div>
              {selectedOrderForSlip.deliveryCharge > 0 && (
                <div className="flex justify-between">
                  <span>Delivery Charge:</span>
                  <span>Rs. {selectedOrderForSlip.deliveryCharge}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-xs border-t border-black pt-1">
                <span>GRAND TOTAL:</span>
                <span>Rs. {selectedOrderForSlip.totalAmount}</span>
              </div>
            </div>

            <div className="space-y-0.5 font-mono text-[9px] pt-1.5 border-t border-black">
              <p>Payment: {selectedOrderForSlip.paymentMethod} ({selectedOrderForSlip.paymentStatus})</p>
              {selectedOrderForSlip.paymentTxnId && <p>Txn ID: {selectedOrderForSlip.paymentTxnId}</p>}
              {selectedOrderForSlip.specialInstructions && (
                <p className="italic font-sans mt-1">** Notes: {selectedOrderForSlip.specialInstructions}</p>
              )}
            </div>

            <div className="text-center pt-5 space-y-0.5 font-mono text-[8px] border-t border-black/20">
              <p>Thank you for dining at Koffee Hub!</p>
              <p>Brewed with premium beans, crafted with joy.</p>
            </div>
          </div>
        )}
      </div>

      {/* 2. MAIN APPLICATION CONTENT VIEW (Hidden on printer) */}
      <div className="print:hidden flex flex-col flex-1">
        
        {/* Navigation Header */}
        <header className={`p-4 border-b flex flex-col md:flex-row justify-between items-center gap-4 sticky top-0 z-40 shadow-sm ${
          darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
        }`}>
          {/* Brand & User Role */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-800 text-white rounded-xl shadow-md">
              <Coffee className="w-5.5 h-5.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-md font-extrabold tracking-tight">Koffee Hub Sunwal</h1>
                <span className="bg-amber-800/10 dark:bg-amber-500/10 text-amber-800 dark:text-amber-400 font-extrabold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider border border-amber-800/20 dark:border-amber-500/20">
                  {activeUser?.role || 'Super Admin'}
                </span>
              </div>
              <p className="text-[10px] text-stone-400 font-medium">Administrative Reception & Kitchen Display Desk</p>
            </div>
          </div>

          {/* Navigation Controls (Restricted based on permissions) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {hasPermission('orders') && (
              <button
                onClick={() => setActiveTab('orders')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'orders' 
                    ? 'bg-amber-800 text-white' 
                    : darkMode ? 'hover:bg-stone-800 text-stone-300' : 'hover:bg-stone-100 text-stone-600'
                }`}
              >
                <Clipboard className="w-4 h-4" />
                <span>KDS / Order Queue</span>
                {orders.filter(o => o.status === 'Pending').length > 0 && (
                  <span className="bg-red-500 text-white font-bold text-[9px] w-4 h-4 rounded-full flex items-center justify-center animate-bounce">
                    {orders.filter(o => o.status === 'Pending').length}
                  </span>
                )}
              </button>
            )}
            
            {hasPermission('menu') && (
              <button
                onClick={() => setActiveTab('menu')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'menu' 
                    ? 'bg-amber-800 text-white' 
                    : darkMode ? 'hover:bg-stone-800 text-stone-300' : 'hover:bg-stone-100 text-stone-600'
                }`}
              >
                <Grid className="w-4 h-4" />
                <span>Menu Editor</span>
              </button>
            )}
            
            {hasPermission('tables') && (
              <button
                onClick={() => setActiveTab('tables')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'tables' 
                    ? 'bg-amber-800 text-white' 
                    : darkMode ? 'hover:bg-stone-800 text-stone-300' : 'hover:bg-stone-100 text-stone-600'
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>Tables & QR Cards</span>
              </button>
            )}
            
            {hasPermission('reports') && (
              <button
                onClick={() => setActiveTab('reports')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'reports' 
                    ? 'bg-amber-800 text-white' 
                    : darkMode ? 'hover:bg-stone-800 text-stone-300' : 'hover:bg-stone-100 text-stone-600'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>Sales Ledger</span>
              </button>
            )}
          </div>

          {/* Quick Config / Utilities */}
          <div className="flex items-center gap-1.5">
            {/* Audio Indicator */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl border transition ${
                soundEnabled 
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-600' 
                  : 'bg-stone-200 border-stone-300 dark:bg-stone-800 dark:border-stone-700 text-stone-400'
              }`}
              title={soundEnabled ? 'Chimes are active' : 'Chimes are muted'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {/* Log Out */}
            <button
              onClick={handleLogout}
              className="p-2 bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 border border-red-500/20 rounded-xl transition text-xs font-bold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Dashboard Main Content Area */}
        <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl w-full mx-auto">
          
          {/* HIGH-LEVEL LOW STOCK ALERT FLOATER BANNER */}
          {lowStockItems.length > 0 && activeUser?.role !== 'Kitchen Staff' && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-bold">
                <AlertCircle className="w-4 h-4 text-red-500 animate-pulse" />
                <span>
                  CRITICAL STOCK WARNING: {lowStockItems.length} delicacies are critically low on stock (under 5 remaining).
                </span>
              </div>
              <div className="flex gap-1.5 self-end sm:self-auto">
                <button
                  onClick={() => {
                    setActiveTab('menu');
                    alert("Please restock the items flagged below with red indicators.");
                  }}
                  className="bg-red-600 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-xl hover:bg-red-700 transition"
                >
                  Manage Stock levels
                </button>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            
            {/* TAB 1: Live Orders Queue */}
            {activeTab === 'orders' && hasPermission('orders') && (
              <motion.div
                key="orders_tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                {/* Statistics Cards */}
                {activeUser?.role !== 'Kitchen Staff' && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className={`p-4 rounded-2xl border flex items-center gap-3.5 ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'}`}>
                      <div className="p-3 bg-amber-500/10 text-amber-600 rounded-xl">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Pending Orders</p>
                        <p className="text-xl font-extrabold font-mono text-amber-600">{orders.filter(o => o.status === 'Pending').length}</p>
                      </div>
                    </div>

                    <div className={`p-4 rounded-2xl border flex items-center gap-3.5 ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'}`}>
                      <div className="p-3 bg-blue-500/10 text-blue-600 rounded-xl animate-pulse">
                        <ChefHat className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Active Prep Cooking</p>
                        <p className="text-xl font-extrabold font-mono text-blue-600">{orders.filter(o => ['Accepted', 'Preparing'].includes(o.status)).length}</p>
                      </div>
                    </div>

                    <div className={`p-4 rounded-2xl border flex items-center gap-3.5 ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'}`}>
                      <div className="p-3 bg-green-500/10 text-green-600 rounded-xl">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Dispatched / Ready</p>
                        <p className="text-xl font-extrabold font-mono text-green-600">{orders.filter(o => o.status === 'Ready').length}</p>
                      </div>
                    </div>

                    <div className={`p-4 rounded-2xl border flex items-center gap-3.5 ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'}`}>
                      <div className="p-3 bg-stone-500/10 text-stone-600 rounded-xl">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Completed Today</p>
                        <p className="text-xl font-extrabold font-mono text-stone-600 dark:text-stone-300">{summary.todayCompletedCount}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Filter Controls Bar */}
                <div className={`p-4 rounded-2xl border flex flex-col md:flex-row justify-between items-center gap-4 ${
                  darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100'
                }`}>
                  <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
                    <button
                      onClick={() => setOrderFilter('active')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                        orderFilter === 'active' 
                          ? 'bg-amber-800 text-white shadow' 
                          : darkMode ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Active ({orders.filter(o => ['Pending', 'Accepted', 'Preparing', 'Ready'].includes(o.status)).length})
                    </button>
                    <button
                      onClick={() => setOrderFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                        orderFilter === 'all' 
                          ? 'bg-amber-800 text-white' 
                          : darkMode ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      All Orders ({orders.length})
                    </button>
                    <button
                      onClick={() => setOrderFilter('Completed')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                        orderFilter === 'Completed' 
                          ? 'bg-amber-800 text-white' 
                          : darkMode ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Completed ({orders.filter(o => o.status === 'Completed').length})
                    </button>
                    <button
                      onClick={() => setOrderFilter('Cancelled')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                        orderFilter === 'Cancelled' 
                          ? 'bg-amber-800 text-white' 
                          : darkMode ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Cancelled ({orders.filter(o => o.status === 'Cancelled').length})
                    </button>
                  </div>

                  {/* Dropdowns Filters */}
                  <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
                    <div className="flex items-center gap-1.5">
                      <Filter className="w-3.5 h-3.5 text-stone-400" />
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={`text-[11px] px-2.5 py-2 rounded-lg border outline-none font-bold ${
                          darkMode ? 'bg-stone-800 border-stone-700 text-white' : 'bg-white border-stone-200 text-stone-700'
                        }`}
                      >
                        <option value="all">Status: All</option>
                        <option value="Pending">Pending</option>
                        <option value="Accepted">Accepted</option>
                        <option value="Preparing">Preparing</option>
                        <option value="Ready">Ready</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className={`text-[11px] px-2.5 py-2 rounded-lg border outline-none font-bold ${
                          darkMode ? 'bg-stone-800 border-stone-700 text-white' : 'bg-white border-stone-200 text-stone-700'
                        }`}
                      >
                        <option value="all">Type: All</option>
                        <option value="Table">Table Order</option>
                        <option value="Delivery">Home Delivery</option>
                        <option value="Pickup">Self-Pickup</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Orders Queue Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredOrders.map((order) => {
                    const timeAgo = Math.round((Date.now() - order.createdAt) / 60000);
                    
                    return (
                      <motion.div
                        layout
                        key={order.id}
                        className={`rounded-2xl border p-4.5 flex flex-col justify-between transition duration-200 shadow-sm relative ${
                          order.status === 'Pending' ? 'ring-2 ring-amber-500 animate-pulse-slow' : ''
                        } ${
                          darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-150 hover:shadow-md'
                        }`}
                      >
                        <div>
                          {/* Card Top Block */}
                          <div className="flex justify-between items-start gap-2 mb-3.5">
                            <div>
                              <div className="flex items-center gap-1.5">
                                {order.orderType === 'Table' && <Coffee className="w-3.5 h-3.5 text-amber-700" />}
                                {order.orderType === 'Delivery' && <Truck className="w-3.5 h-3.5 text-emerald-600" />}
                                {order.orderType === 'Pickup' && <Store className="w-3.5 h-3.5 text-blue-600" />}
                                
                                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                  order.orderType === 'Table' ? 'bg-amber-100 text-amber-950' :
                                  order.orderType === 'Delivery' ? 'bg-emerald-100 text-emerald-950' : 'bg-blue-100 text-blue-950'
                                }`}>
                                  {order.orderType === 'Table' ? order.tableName : order.orderType}
                                </span>
                              </div>
                              <p className="text-[10px] text-stone-400 mt-1 font-mono font-bold">
                                Invoice: {order.invoiceNumber || order.id.slice(-6).toUpperCase()}
                              </p>
                              <p className="text-xs font-extrabold text-stone-800 dark:text-stone-200 mt-1.5">
                                Client: {order.customerName || 'Valued Guest'}
                              </p>
                            </div>

                            <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                              order.status === 'Pending' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                              order.status === 'Accepted' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                              order.status === 'Preparing' ? 'bg-orange-100 text-orange-800 border-orange-300' :
                              order.status === 'Ready' ? 'bg-green-100 text-green-800 border-green-300 animate-pulse' :
                              order.status === 'Completed' ? 'bg-stone-100 text-stone-600 border-stone-200' : 'bg-red-100 text-red-800 border-red-300'
                            }`}>
                              {order.status}
                            </span>
                          </div>

                          {/* Order Details box */}
                          {order.deliveryDetails && (
                            <div className="p-2.5 bg-stone-50 dark:bg-stone-850 rounded-xl border border-stone-100 dark:border-stone-800 mb-3 text-[10px] space-y-0.5 text-stone-600 dark:text-stone-300">
                              <p className="font-extrabold text-stone-900 dark:text-white">Delivery Coordinates:</p>
                              <p>Phone: <span className="font-bold underline">{order.deliveryDetails.phone}</span></p>
                              <p>Addr: {order.deliveryDetails.address}</p>
                              <p className="text-stone-400">Landmark: {order.deliveryDetails.location}</p>
                              {order.deliveryDetails.deliveryNote && <p className="italic">Note: "{order.deliveryDetails.deliveryNote}"</p>}
                            </div>
                          )}

                          {order.pickupDetails && (
                            <div className="p-2.5 bg-stone-50 dark:bg-stone-850 rounded-xl border border-stone-100 dark:border-stone-800 mb-3 text-[10px] space-y-0.5 text-stone-600 dark:text-stone-300">
                              <p className="font-extrabold text-stone-900 dark:text-white">Pickup Schedule:</p>
                              <p>Contact Phone: <span className="font-bold underline">{order.pickupDetails.phone}</span></p>
                              <p className="text-blue-600 font-extrabold">Ready at Time: {order.pickupDetails.pickupTime}</p>
                            </div>
                          )}

                          {/* Items Lists */}
                          <div className="space-y-1.5 border-t border-b border-stone-100 dark:border-stone-800 py-3 text-xs">
                            {order.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between text-stone-700 dark:text-stone-300">
                                <span>{it.quantity}x <span className="font-medium text-stone-900 dark:text-stone-100">{it.name}</span></span>
                                <span className="font-mono text-[11px] text-stone-500">Rs. {it.price * it.quantity}</span>
                              </div>
                            ))}
                          </div>

                          {/* Special Chef Notes */}
                          {order.specialInstructions && (
                            <div className="p-2.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-800 dark:text-yellow-400 text-[10px] rounded-xl my-3 italic">
                              💡 Instruction: "{order.specialInstructions}"
                            </div>
                          )}

                          {/* Financials Breakdown */}
                          {activeUser?.role !== 'Kitchen Staff' && (
                            <div className="flex justify-between items-center py-2 text-xs font-bold">
                              <span className="text-stone-400">Bill Breakdown:</span>
                              <div className="text-right">
                                <span className="font-mono text-sm text-amber-950 dark:text-amber-400">NPR {order.totalAmount}</span>
                                {order.deliveryCharge > 0 && <span className="block text-[9px] text-stone-400 font-normal">(Incl. Rs.100 delivery fee)</span>}
                              </div>
                            </div>
                          )}

                          {/* Payment status badge */}
                          {activeUser?.role !== 'Kitchen Staff' && (
                            <div className="flex items-center gap-1.5 pt-1.5 pb-2.5">
                              <span className="text-[10px] text-stone-400 font-bold uppercase">Payment:</span>
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                                order.paymentStatus === 'Paid' 
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400' 
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/20 dark:text-amber-400'
                              }`}>
                                {order.paymentStatus === 'Paid' ? `PAID via ${order.paymentMethod}` : `UNPAID COD`}
                              </span>
                              
                              {order.paymentStatus !== 'Paid' && (
                                <button 
                                  onClick={() => handleMarkAsPaid(order.id)}
                                  className="text-[10px] text-amber-800 dark:text-amber-400 hover:underline font-bold"
                                >
                                  (Mark Paid)
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* State Machine Transition Controls */}
                        <div className="pt-3 border-t border-stone-100 dark:border-stone-800/60 space-y-2">
                          <p className="text-[10px] text-stone-400 font-mono text-right">{timeAgo} minutes ago</p>
                          <div className="grid grid-cols-2 gap-2">
                            {order.status === 'Pending' && (
                              <>
                                <button
                                  onClick={() => handleUpdateOrderStatus(order.id, 'Cancelled')}
                                  className="py-2 text-[10px] font-bold text-red-600 border border-red-200 dark:border-red-900 rounded-xl hover:bg-red-500 hover:text-white transition"
                                >
                                  Reject Order
                                </button>
                                <button
                                  onClick={() => handleUpdateOrderStatus(order.id, 'Accepted')}
                                  className="py-2 text-[10px] font-black text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition shadow"
                                >
                                  Accept Order Slot
                                </button>
                              </>
                            )}

                            {order.status === 'Accepted' && (
                              <button
                                onClick={() => handleUpdateOrderStatus(order.id, 'Preparing')}
                                className="col-span-2 py-2 text-[10px] font-black text-white bg-orange-500 rounded-xl hover:bg-orange-600 transition shadow"
                              >
                                🔥 Start Preparing Food
                              </button>
                            )}

                            {order.status === 'Preparing' && (
                              <button
                                onClick={() => handleUpdateOrderStatus(order.id, 'Ready')}
                                className="col-span-2 py-2 text-[10px] font-black text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition shadow"
                              >
                                🔔 Dispatch Ready for Service
                              </button>
                            )}

                            {order.status === 'Ready' && (
                              <button
                                onClick={() => handleUpdateOrderStatus(order.id, 'Completed')}
                                className="col-span-2 py-2 text-[10px] font-black text-white bg-stone-800 dark:bg-stone-100 dark:text-stone-900 rounded-xl hover:bg-stone-950 dark:hover:bg-white transition shadow"
                              >
                                ✅ Complete & Archive Bill
                              </button>
                            )}

                            {['Completed', 'Cancelled'].includes(order.status) && (
                              <div className="col-span-2 text-center text-[10px] text-stone-400 bg-stone-100 dark:bg-stone-850 p-1.5 rounded-lg border border-stone-200/40">
                                Order flow fully archived
                              </div>
                            )}
                          </div>

                          {/* Print Invoice trigger */}
                          {activeUser?.role !== 'Kitchen Staff' && (
                            <button
                              onClick={() => handlePrintSlip(order)}
                              className="w-full py-1.5 border border-stone-200 dark:border-stone-800 text-[10px] font-bold text-stone-600 dark:text-stone-300 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 transition flex items-center justify-center gap-1.5"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Print Bill Receipt</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {filteredOrders.length === 0 && (
                    <div className="col-span-full text-center py-12 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl">
                      <Clipboard className="w-10 h-10 text-stone-300 dark:text-stone-700 mx-auto mb-2" />
                      <p className="text-sm font-semibold">No active orders</p>
                      <p className="text-xs text-stone-400 mt-1">Orders placed by customers will stream here instantly.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* TAB 2: Menu Product Catalog Editor */}
            {activeTab === 'menu' && hasPermission('menu') && (
              <motion.div
                key="menu_tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h3 className="font-serif text-xl font-bold tracking-tight">Culinary Catalogue Management</h3>
                    <p className="text-xs text-stone-400">Edit prices, descriptions, and manage live stock quantities</p>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => setIsCategoryModalOpen(true)}
                      className="flex-1 sm:flex-initial border border-stone-200 dark:border-stone-800 text-xs font-bold py-2.5 px-4 rounded-xl transition hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      + Create Category
                    </button>
                    <button
                      onClick={handleOpenAddMenuItem}
                      className="flex-1 sm:flex-initial bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-1.5 shadow"
                    >
                      <Plus className="w-4 h-4" /> Add Delicacy
                    </button>
                  </div>
                </div>

                {/* Categories Count Quick Cards */}
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {categories.map(cat => (
                    <span 
                      key={cat.id} 
                      className={`text-xs px-3.5 py-1.5 rounded-xl border font-semibold flex items-center gap-1.5 shrink-0 ${
                        darkMode ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-white border-stone-200 text-stone-600'
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span className="font-mono text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded-full">
                        {menuItems.filter(i => i.categoryId === cat.id).length}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Menu Editor Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {menuItems.map((item) => {
                    const catName = categories.find(c => c.id === item.categoryId)?.name || 'Other';
                    const isOutOfStock = item.stockQuantity !== undefined && item.stockQuantity <= 0;
                    const isLowStock = item.stockQuantity !== undefined && item.stockQuantity <= 5 && item.stockQuantity > 0;
                    
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-4.5 flex gap-4 transition relative ${
                          darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100 shadow-sm hover:shadow-md'
                        }`}
                      >
                        {/* Food Image */}
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0 relative">
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          {isOutOfStock ? (
                            <div className="absolute inset-0 bg-red-600/75 flex items-center justify-center">
                              <span className="text-[9px] font-black text-white px-1 py-0.5 rounded uppercase">Sold Out</span>
                            </div>
                          ) : !item.isAvailable ? (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <span className="text-[9px] font-bold text-white bg-stone-600 px-1 py-0.5 rounded uppercase">Deactivated</span>
                            </div>
                          ) : null}
                        </div>

                        {/* Food Info */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start gap-1">
                              <h4 className="font-extrabold text-xs line-clamp-1 text-stone-900 dark:text-stone-100">{item.name}</h4>
                              <span className="text-[9px] bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                                {catName}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-400 line-clamp-2 mt-0.5 leading-relaxed">{item.description}</p>
                          </div>

                          {/* Stock status inside edit card */}
                          <div className="flex items-center gap-1.5 mt-2">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-lg flex items-center gap-1 ${
                              isOutOfStock ? 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300' :
                              isLowStock ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 animate-pulse' :
                              'bg-stone-100 text-stone-600 dark:bg-stone-850 dark:text-stone-300'
                            }`}>
                              <Package className="w-3 h-3" />
                              <span>Stock: {item.stockQuantity !== undefined ? item.stockQuantity : 'N/A'} units</span>
                            </span>

                            {/* Quick Restock button shortcut */}
                            <button
                              onClick={() => handleQuickRestock(item)}
                              className="text-[10px] bg-stone-100 hover:bg-amber-850 hover:text-white dark:bg-stone-800 dark:hover:bg-amber-800 px-1.5 py-0.5 rounded-lg border border-stone-200 dark:border-stone-700 transition"
                              title="Instantly add +50 units stock"
                            >
                              +50 Restock
                            </button>
                          </div>

                          <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-850">
                            <span className="font-mono text-xs font-black text-amber-950 dark:text-amber-400">Rs. {item.price}</span>
                            
                            <div className="flex items-center gap-1">
                              {/* Availability Switch */}
                              <button
                                onClick={() => handleToggleAvailability(item)}
                                className={`text-[10px] font-bold px-2 py-1 rounded-lg ${
                                  item.isAvailable 
                                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400' 
                                    : 'bg-red-50 text-red-800 dark:bg-red-950/20 dark:text-red-400'
                                }`}
                              >
                                {item.isAvailable ? 'Active' : 'Muted'}
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => handleOpenEditMenuItem(item)}
                                className="p-1.5 hover:bg-stone-150 dark:hover:bg-stone-850 rounded-lg text-stone-500 hover:text-amber-800"
                                title="Edit Item Details"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteMenuItem(item.id)}
                                className="p-1.5 hover:bg-stone-150 dark:hover:bg-stone-850 rounded-lg text-stone-500 hover:text-red-600"
                                title="Delete Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* TAB 3: Tables and QR Generators */}
            {activeTab === 'tables' && hasPermission('tables') && (
              <motion.div
                key="tables_tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-serif text-xl font-bold tracking-tight">Table QR Code Seating Suite</h3>
                    <p className="text-xs text-stone-400">Add physical tables and download their unique self-ordering QR codes (Support up to 20 tables)</p>
                  </div>

                  <button
                    onClick={() => setIsTableModalOpen(true)}
                    className="bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition flex items-center gap-1.5 shadow"
                  >
                    <Plus className="w-4 h-4" /> Create New Table
                  </button>
                </div>

                {/* Table QR Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {tables.map((table) => {
                    const orderUrl = `${window.location.origin}${window.location.pathname}?table=${table.id}`;
                    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(orderUrl)}`;
                    
                    return (
                      <div
                        key={table.id}
                        className={`rounded-3xl border p-5 flex flex-col items-center text-center transition ${
                          darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100 shadow-sm hover:shadow-md'
                        }`}
                      >
                        {/* QR Code Container */}
                        <div className="bg-white p-3 rounded-2xl shadow-inner border border-stone-100 mb-4">
                          <img 
                            src={qrApiUrl} 
                            alt={`QR Code for ${table.name}`}
                            className="w-36 h-36 object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        <h4 className="font-serif text-base font-extrabold text-stone-800 dark:text-stone-100 mb-1">{table.name}</h4>
                        
                        {/* Table Status Badge & Toggle (Full CRUD Status Management) */}
                        <div className="mb-3 flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                            table.status === 'Inactive' 
                              ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          }`}>
                            {table.status || 'Active'}
                          </span>
                          <button
                            onClick={async () => {
                              const newStatus = (table.status === 'Inactive') ? 'Active' : 'Inactive';
                              try {
                                await updateDoc(doc(db, 'tables', table.id), { status: newStatus });
                              } catch (e) {
                                alert("Failed to update status: " + e);
                              }
                            }}
                            className="text-[10px] text-amber-500 hover:text-amber-400 hover:underline font-bold transition"
                          >
                            Toggle Active
                          </button>
                        </div>
                        
                        <p className="text-[9px] text-stone-400 font-mono select-all bg-stone-100 dark:bg-stone-850 p-2 rounded-xl w-full truncate max-w-xs mb-4">
                          {orderUrl}
                        </p>

                        <div className="flex gap-2 w-full mt-auto">
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(orderUrl);
                              alert("Simulated Customer Seating Order Link Copied!");
                            }}
                            className="flex-1 py-2 text-[10px] font-bold border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800 transition"
                          >
                            Copy Link
                          </button>
                          
                          <button
                            onClick={() => {
                              const printWindow = window.open('', '_blank');
                              if (printWindow) {
                                printWindow.document.write(`
                                  <html>
                                    <head>
                                      <title>Print QR Table Card - ${table.name}</title>
                                      <style>
                                        body { font-family: sans-serif; text-align: center; padding: 40px; }
                                        .card { border: 2px solid #ccc; border-radius: 20px; padding: 30px; display: inline-block; max-width: 320px; }
                                        .qr { width: 220px; height: 220px; margin: 20px 0; }
                                        .logo { font-weight: bold; font-size: 18px; color: #78350f; }
                                      </style>
                                    </head>
                                    <body>
                                      <div class="card">
                                        <div class="logo">☕ KOFFEE HUB SUNWAL</div>
                                        <p style="font-size:12px;color:#666;">Scan QR Code to Order Self-Service</p>
                                        <img src="${qrApiUrl}" class="qr" />
                                        <h2>${table.name}</h2>
                                        <p style="font-size:10px;color:#888;">Order ID references this physical table instantly</p>
                                      </div>
                                      <script>window.onload = function() { window.print(); }</script>
                                    </body>
                                  </html>
                                `);
                                printWindow.document.close();
                              }
                            }}
                            className="flex-1 py-2 text-[10px] font-black text-white bg-amber-800 hover:bg-amber-900 rounded-xl transition shadow flex items-center justify-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print QR Card</span>
                          </button>

                          <button
                            onClick={() => handleDeleteTable(table.id)}
                            className="p-2 border border-red-200 dark:border-red-900 text-red-600 rounded-xl hover:bg-red-500 hover:text-white transition"
                            title="Delete Table"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* TAB 4: Sales Ledger & Analytics */}
            {activeTab === 'reports' && hasPermission('reports') && (
              <motion.div
                key="reports_tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                {/* Analytics summary rows */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100 shadow-sm'}`}>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Daily Revenue (Today)</h4>
                    <p className="text-2xl font-black font-mono text-emerald-600 mt-1">Rs. {summary.todaySales}</p>
                    <p className="text-[10px] text-stone-400 mt-1 font-medium">From {summary.todayCompletedCount} served orders today</p>
                  </div>

                  <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100 shadow-sm'}`}>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Cumulative Revenue (Total)</h4>
                    <p className="text-2xl font-black font-mono text-amber-950 dark:text-amber-400 mt-1">Rs. {summary.totalSales}</p>
                    <p className="text-[10px] text-stone-400 mt-1 font-medium">From {summary.completedOrdersCount} historical transactions</p>
                  </div>

                  <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-100 shadow-sm'}`}>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Order Channel Distributions</h4>
                    <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-center text-[10px] font-bold text-stone-600 dark:text-stone-300">
                      <div className="bg-amber-50 dark:bg-amber-950/20 p-1.5 rounded-lg border border-amber-100/40">
                        <p className="text-amber-800 dark:text-amber-300 text-sm font-black">{summary.typeDistribution.table}</p>
                        <p>Table QR</p>
                      </div>
                      <div className="bg-emerald-50 dark:bg-emerald-950/20 p-1.5 rounded-lg border border-emerald-100/40">
                        <p className="text-emerald-800 dark:text-emerald-300 text-sm font-black">{summary.typeDistribution.delivery}</p>
                        <p>Delivery</p>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-950/20 p-1.5 rounded-lg border border-blue-100/40">
                        <p className="text-blue-800 dark:text-blue-300 text-sm font-black">{summary.typeDistribution.pickup}</p>
                        <p>Pickup</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Popular Products Chart */}
                <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-150 shadow-sm'}`}>
                  <h4 className="text-xs font-black uppercase tracking-wider text-stone-400 mb-4">Top 5 Best Selling Delicacies</h4>
                  <div className="space-y-3.5">
                    {summary.popularItems.map((it, idx) => {
                      const maxCount = Math.max(...summary.popularItems.map(p => p.count)) || 1;
                      const percent = (it.count / maxCount) * 100;
                      return (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-stone-800 dark:text-stone-100">{it.name}</span>
                            <span className="text-stone-400">{it.count} orders served <span className="text-stone-300">•</span> Rs. {it.sales}</span>
                          </div>
                          <div className="w-full bg-stone-100 dark:bg-stone-850 h-3 rounded-full overflow-hidden">
                            <div 
                              className="bg-amber-800 h-full rounded-full" 
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    {summary.popularItems.length === 0 && (
                      <p className="text-xs text-stone-400 text-center py-6">Serve orders to populate trending graphs</p>
                    )}
                  </div>
                </div>

                {/* SEARCHABLE BILLING LEDGER HISTORY */}
                <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-150 shadow-sm'} space-y-4`}>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-stone-400">Searchable Billings Ledger</h4>
                      <p className="text-[11px] text-stone-500">Query past invoices, table seating, or contact names</p>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 w-3.5 h-3.5" />
                      <input 
                        type="text"
                        placeholder="Search Invoice, Customer, Phone..."
                        value={billingSearchQuery}
                        onChange={(e) => setBillingSearchQuery(e.target.value)}
                        className={`w-full text-xs pl-9 pr-4 py-2.5 rounded-xl border outline-none ${
                          darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Billings Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[600px]">
                      <thead>
                        <tr className="border-b border-stone-200 dark:border-stone-800 text-[10px] font-black uppercase text-stone-400">
                          <th className="py-2.5">Invoice No</th>
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5">Channel Type</th>
                          <th className="py-2.5">Customer Name</th>
                          <th className="py-2.5 font-mono">Amount</th>
                          <th className="py-2.5">Status</th>
                          <th className="py-2.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders
                          .filter(o => {
                            if (!billingSearchQuery) return true;
                            const term = billingSearchQuery.toLowerCase();
                            return (
                              o.invoiceNumber?.toLowerCase().includes(term) ||
                              o.customerName?.toLowerCase().includes(term) ||
                              o.tableName?.toLowerCase().includes(term) ||
                              (o.deliveryDetails?.phone || '').includes(term)
                            );
                          })
                          .map((order) => (
                            <tr key={order.id} className="border-b border-stone-100 dark:border-stone-850 hover:bg-stone-50 dark:hover:bg-stone-850/55">
                              <td className="py-2.5 font-mono font-bold text-amber-800 dark:text-amber-400">
                                {order.invoiceNumber || `KH-TX-${order.id.slice(-6).toUpperCase()}`}
                              </td>
                              <td className="py-2.5 text-stone-500">
                                {new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="py-2.5">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                                  order.orderType === 'Table' ? 'bg-amber-50 text-amber-800' :
                                  order.orderType === 'Delivery' ? 'bg-emerald-50 text-emerald-800' : 'bg-blue-50 text-blue-800'
                                }`}>
                                  {order.orderType === 'Table' ? order.tableName : order.orderType}
                                </span>
                              </td>
                              <td className="py-2.5 font-bold text-stone-800 dark:text-stone-200">
                                {order.customerName || 'Walk-in Seating'}
                              </td>
                              <td className="py-2.5 font-mono font-black text-stone-900 dark:text-white">
                                Rs. {order.totalAmount}
                              </td>
                              <td className="py-2.5">
                                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${
                                  order.status === 'Completed' ? 'bg-green-100 text-green-800 border-green-200' :
                                  order.status === 'Cancelled' ? 'bg-red-100 text-red-800 border-red-200' : 'bg-amber-100 text-amber-800 border-amber-200'
                                }`}>
                                  {order.status}
                                </span>
                              </td>
                              <td className="py-2.5">
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handlePrintSlip(order)}
                                    className="p-1 hover:bg-stone-100 dark:hover:bg-stone-850 text-amber-850 rounded text-[10px] font-bold underline"
                                  >
                                    View Receipt
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Danger Zone: System Reset & Database Wipe */}
                <div className="p-6 rounded-3xl border border-red-500/20 bg-red-500/5 mt-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-600/10 text-red-500 rounded-xl">
                      <AlertCircle className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black uppercase tracking-wider text-red-500">System Reset & Database Wipe (Danger Zone)</h4>
                      <p className="text-[11px] text-stone-400">Permanently clear all database tables, reset seating, wipe sales ledger, and reset default menus.</p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={async () => {
                        const confirmReset1 = window.confirm("🚨 WARNING: This will permanently delete all previous orders, bills, customer records, and custom tables, then start with a clean empty system. Are you absolutely sure?");
                        if (!confirmReset1) return;
                        
                        const confirmReset2 = window.confirm("This action IS IRREVERSIBLE. Click OK to confirm full Koffee Hub Sunwal system wipe.");
                        if (!confirmReset2) return;

                        try {
                          await clearAndResetDatabase();
                          alert("🎉 Success! The system and database have been fully reset and cleared to a clean state. The tables have been recreated.");
                          window.location.reload();
                        } catch (e) {
                          alert("Failed to reset database: " + e);
                        }
                      }}
                      className="bg-red-600 hover:bg-red-750 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl transition shadow active:scale-95"
                    >
                      Delete All Demo & Test Data Completely
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>

      {/* 3. MODALS CONTAINER */}
      
      {/* 3A. Menu Item Form Modal */}
      <AnimatePresence>
        {isMenuModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMenuModalOpen(false)}
              className="absolute inset-0 bg-black"
            />
            
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`w-full max-w-lg p-6 rounded-3xl shadow-2xl z-10 max-h-[90%] overflow-y-auto relative border ${
                darkMode ? 'bg-stone-900 border-stone-800 text-white' : 'bg-white border-stone-100 text-stone-800'
              }`}
            >
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-stone-100 dark:border-stone-800">
                <h3 className="font-serif text-lg font-bold">
                  {editingMenuItem ? 'Edit Delicacy' : 'Add New Delicacy'}
                </h3>
                <button 
                  onClick={() => setIsMenuModalOpen(false)}
                  className="p-1 bg-stone-100 dark:bg-stone-800 rounded-full text-stone-500 hover:text-stone-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveMenuItem} className="space-y-4 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Item Name</label>
                  <input
                    type="text"
                    required
                    placeholder="E.g., Steam Chicken Momo"
                    value={menuItemForm.name}
                    onChange={(e) => setMenuItemForm({ ...menuItemForm, name: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Price (NPR)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={menuItemForm.price}
                      onChange={(e) => setMenuItemForm({ ...menuItemForm, price: parseFloat(e.target.value) || 0 })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${
                        darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Prep Time (mins)</label>
                    <input
                      type="number"
                      min={1}
                      value={menuItemForm.prepTime}
                      onChange={(e) => setMenuItemForm({ ...menuItemForm, prepTime: parseInt(e.target.value) || 5 })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${
                        darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                      }`}
                    />
                  </div>

                  {/* Stock Quantity Input Field */}
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Quantity Stock</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={menuItemForm.stockQuantity}
                      onChange={(e) => setMenuItemForm({ ...menuItemForm, stockQuantity: parseInt(e.target.value) || 0 })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${
                        darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Category</label>
                    <select
                      value={menuItemForm.categoryId}
                      onChange={(e) => setMenuItemForm({ ...menuItemForm, categoryId: e.target.value })}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Menu Visibility Status</label>
                    <select
                      value={menuItemForm.isAvailable ? 'true' : 'false'}
                      onChange={(e) => setMenuItemForm({ ...menuItemForm, isAvailable: e.target.value === 'true' })}
                      className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                        darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <option value="true">Active Selections</option>
                      <option value="false">Muted (Out of Stock)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">culinary description</label>
                  <textarea
                    required
                    placeholder="Enter short description of the food flavor or brewing methods..."
                    rows={3}
                    value={menuItemForm.description}
                    onChange={(e) => setMenuItemForm({ ...menuItemForm, description: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border outline-none resize-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                </div>

                {/* Preset Image Picker */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Choose Food Image Preset</label>
                  <div className="grid grid-cols-5 gap-2 overflow-y-auto max-h-24 p-1.5 border border-stone-150 dark:border-stone-800 rounded-xl bg-stone-50 dark:bg-stone-850">
                    {PRESET_IMAGES.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setMenuItemForm({ ...menuItemForm, image: img.url })}
                        className={`relative rounded-lg overflow-hidden h-11 border transition ${
                          menuItemForm.image === img.url ? 'ring-2 ring-amber-800 border-transparent' : 'border-stone-200 dark:border-stone-800'
                        }`}
                        title={img.name}
                      >
                        <img src={img.url} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Or Custom Image URL</label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={menuItemForm.image}
                    onChange={(e) => setMenuItemForm({ ...menuItemForm, image: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                </div>

                <div className="flex gap-2.5 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsMenuModalOpen(false)}
                    className="flex-1 py-3 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-amber-800 hover:bg-amber-900 text-white py-3 rounded-xl font-bold transition shadow-md shadow-amber-950/10"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3B. Table Creator Modal */}
      <AnimatePresence>
        {isTableModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTableModalOpen(false)}
              className="absolute inset-0 bg-black"
            />
            
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`w-full max-w-sm p-6 rounded-3xl shadow-2xl z-10 border ${
                darkMode ? 'bg-stone-900 border-stone-800 text-white' : 'bg-white border-stone-100 text-stone-800'
              }`}
            >
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-stone-100 dark:border-stone-800">
                <h3 className="font-serif text-base font-bold">Add Physical Seating Table</h3>
                <button onClick={() => setIsTableModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddTable} className="space-y-4 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">Table Display Name</label>
                  <input
                    type="text"
                    required
                    placeholder="E.g., Table 21"
                    value={newTableName}
                    onChange={(e) => setNewTableName(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTableModalOpen(false)}
                    className="flex-1 py-2.5 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-50 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-amber-800 text-white hover:bg-amber-900 py-2.5 rounded-xl font-bold transition shadow"
                  >
                    Generate Table ID
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3C. Category Creator Modal */}
      <AnimatePresence>
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCategoryModalOpen(false)}
              className="absolute inset-0 bg-black"
            />
            
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`w-full max-w-sm p-6 rounded-3xl shadow-2xl z-10 border ${
                darkMode ? 'bg-stone-900 border-stone-800 text-white' : 'bg-white border-stone-100 text-stone-800'
              }`}
            >
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-stone-100 dark:border-stone-800">
                <h3 className="font-serif text-base font-bold">Create New Food Category</h3>
                <button onClick={() => setIsCategoryModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddCategory} className="space-y-4 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">Category Name</label>
                  <input
                    type="text"
                    required
                    placeholder="E.g., Special Burgers"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">Select Theme Icon</label>
                  <select
                    value={newCategoryIcon}
                    onChange={(e) => setNewCategoryIcon(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                      darkMode ? 'bg-stone-850 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-700'
                    }`}
                  >
                    <option value="Coffee">Coffee Cup</option>
                    <option value="CupSoda">Glass with Straw</option>
                    <option value="Cookie">Cookie Biscuit</option>
                    <option value="Utensils">Plate & Spoons</option>
                    <option value="Cake">Birthday Cake</option>
                    <option value="GlassWater">Cold Beverage Bottle</option>
                    <option value="CakeSlice">Pastries Slice</option>
                  </select>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(false)}
                    className="flex-1 py-2.5 border border-stone-200 dark:border-stone-800 rounded-xl hover:bg-stone-50 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-amber-800 text-white hover:bg-amber-900 py-2.5 rounded-xl font-bold transition shadow"
                  >
                    Create Category
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
