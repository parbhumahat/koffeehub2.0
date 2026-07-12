import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  doc, 
  updateDoc,
  getDoc,
  where
} from 'firebase/firestore';
import { db } from '../firebase';
import { MenuItem, Category, OrderItem, Order, OrderStatus, OrderType, PaymentMethod, PaymentStatus, Table } from '../types';
import { 
  Coffee, 
  CupSoda, 
  Cookie, 
  Utensils, 
  Cake, 
  PlusCircle, 
  Search, 
  ShoppingBag, 
  X, 
  Plus, 
  Minus, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  ChevronRight,
  Sparkles,
  Bell,
  Truck,
  Store,
  CreditCard,
  Printer,
  Download,
  Copy,
  Check,
  GlassWater,
  CakeSlice
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Dynamic icon helper to map string names to Lucide elements
const IconRenderer = ({ name, className }: { name: string; className?: string }) => {
  switch (name) {
    case 'Coffee': return <Coffee className={className} />;
    case 'CupSoda': return <CupSoda className={className} />;
    case 'Cookie': return <Cookie className={className} />;
    case 'Utensils': return <Utensils className={className} />;
    case 'Cake': return <Cake className={className} />;
    case 'GlassWater': return <GlassWater className={className} />;
    case 'CakeSlice': return <CakeSlice className={className} />;
    default: return <PlusCircle className={className} />;
  }
};

interface CustomerMenuProps {
  tableIdFromUrl: string | null;
  onNavigateToAdmin: () => void;
}

export default function CustomerMenu({ tableIdFromUrl, onNavigateToAdmin }: CustomerMenuProps) {
  // 1. Data States
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  
  // 2. Ordering Mode & Table Selection
  const [orderType, setOrderType] = useState<OrderType>(tableIdFromUrl ? 'Table' : 'Table');
  const [selectedTable, setSelectedTable] = useState<string | null>(tableIdFromUrl);
  const [tableName, setTableName] = useState<string>('');
  
  // 3. Customer Delivery/Pickup Details
  const [custName, setCustName] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('');
  const [delivAddress, setDelivAddress] = useState<string>('');
  const [delivLocation, setDelivLocation] = useState<string>('');
  const [delivNote, setDelivNote] = useState<string>('');
  const [pickupTime, setPickupTime] = useState<string>('');
  
  // 4. Browsing / Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  
  // 5. Drawer & Modal toggles
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [selectedItemDetail, setSelectedItemDetail] = useState<MenuItem | null>(null);
  
  // 6. Payment states
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [isPaymentSandboxOpen, setIsPaymentSandboxOpen] = useState<boolean>(false);
  const [sandboxPhone, setSandboxPhone] = useState<string>('');
  const [sandboxPin, setSandboxPin] = useState<string>('');
  const [sandboxOtp, setSandboxOtp] = useState<string>('');
  const [sandboxStep, setSandboxStep] = useState<number>(1); // 1: Info, 2: OTP, 3: Success
  const [sandboxError, setSandboxError] = useState<string>('');
  const [simulatedTxnId, setSimulatedTxnId] = useState<string>('');
  
  // 7. Active Order tracking & History
  const [activeOrderId, setActiveOrderId] = useState<string | null>(() => {
    return localStorage.getItem('last_order_id');
  });
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [orderHistory, setOrderHistory] = useState<Order[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [showInvoiceSlip, setShowInvoiceSlip] = useState<Order | null>(null);
  const [copiedInvoice, setCopiedInvoice] = useState<boolean>(false);

  // Load basic data
  useEffect(() => {
    // Categories
    const qCat = query(collection(db, 'categories'));
    const unsubscribeCat = onSnapshot(qCat, (snapshot) => {
      const cats: Category[] = [];
      snapshot.forEach((doc) => {
        cats.push({ id: doc.id, ...doc.data() } as Category);
      });
      setCategories(cats);
    });

    // Menu Items
    const qMenu = query(collection(db, 'menuItems'));
    const unsubscribeMenu = onSnapshot(qMenu, (snapshot) => {
      const items: MenuItem[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as MenuItem);
      });
      setMenuItems(items);
    });

    // Tables
    const qTables = query(collection(db, 'tables'));
    const unsubscribeTables = onSnapshot(qTables, (snapshot) => {
      const tbls: Table[] = [];
      snapshot.forEach((doc) => {
        tbls.push({ id: doc.id, ...doc.data() } as Table);
      });
      setTables(tbls.sort((a, b) => a.name.localeCompare(b.name)));
    });

    return () => {
      unsubscribeCat();
      unsubscribeMenu();
      unsubscribeTables();
    };
  }, []);

  // Sync selected table details
  useEffect(() => {
    if (selectedTable) {
      const found = tables.find(t => t.id === selectedTable);
      if (found) {
        setTableName(found.name);
      } else {
        const getTableName = async () => {
          try {
            const docRef = doc(db, 'tables', selectedTable);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              setTableName(docSnap.data().name);
            } else {
              setTableName(`Table ${selectedTable}`);
            }
          } catch {
            setTableName(`Table ${selectedTable}`);
          }
        };
        getTableName();
      }
    }
  }, [selectedTable, tables]);

  // Set default payment method when orderType shifts
  useEffect(() => {
    if (orderType === 'Table') {
      setPaymentMethod('Cash');
    } else {
      setPaymentMethod('COD');
    }
  }, [orderType]);

  // Listen to Active Order updates
  useEffect(() => {
    if (!activeOrderId) {
      setActiveOrder(null);
      return;
    }

    const docRef = doc(db, 'orders', activeOrderId);
    const unsubscribeOrder = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setActiveOrder({ id: docSnap.id, ...docSnap.data() } as Order);
      } else {
        setActiveOrder(null);
        setActiveOrderId(null);
        localStorage.removeItem('last_order_id');
      }
    }, (err) => {
      console.error("Error listening to order: ", err);
    });

    return () => unsubscribeOrder();
  }, [activeOrderId]);

  // Fetch previous orders of this customer / table for history
  useEffect(() => {
    let q;
    if (orderType === 'Table' && selectedTable) {
      q = query(collection(db, 'orders'), where('tableId', '==', selectedTable));
    } else if (custPhone) {
      q = query(collection(db, 'orders'), where('deliveryDetails.phone', '==', custPhone));
    } else {
      return;
    }
    
    const unsubscribeHistory = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      setOrderHistory(list.sort((a, b) => b.createdAt - a.createdAt));
    });

    return () => unsubscribeHistory();
  }, [selectedTable, orderType, custPhone]);

  // Add to cart with strict stock availability checking
  const handleAddToCart = (item: MenuItem, qty: number = 1) => {
    if (!item.isAvailable || item.stockQuantity <= 0) {
      alert(`${item.name} is currently out of stock!`);
      return;
    }
    
    // Check existing in cart
    const existing = cart.find(i => i.menuItemId === item.id);
    const currentQtyInCart = existing ? existing.quantity : 0;
    
    if (currentQtyInCart + qty > item.stockQuantity) {
      alert(`Sorry, we only have ${item.stockQuantity} cups/pieces of ${item.name} in stock right now.`);
      return;
    }
    
    setCart((prevCart) => {
      if (existing) {
        return prevCart.map(i => 
          i.menuItemId === item.id 
            ? { ...i, quantity: i.quantity + qty } 
            : i
        );
      } else {
        return [...prevCart, {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: qty,
          image: item.image
        }];
      }
    });
    
    setSelectedItemDetail(null);
  };

  const handleUpdateCartQuantity = (menuItemId: string, change: number) => {
    const itemStock = menuItems.find(m => m.id === menuItemId)?.stockQuantity || 999;
    
    setCart((prevCart) => {
      return prevCart.map(i => {
        if (i.menuItemId === menuItemId) {
          const newQty = i.quantity + change;
          if (newQty > itemStock) {
            alert(`Stock limit reached! We only have ${itemStock} units in stock.`);
            return i;
          }
          return newQty > 0 ? { ...i, quantity: newQty } : null;
        }
        return i;
      }).filter((i): i is OrderItem => i !== null);
    });
  };

  const handleRemoveFromCart = (menuItemId: string) => {
    setCart(prevCart => prevCart.filter(i => i.menuItemId !== menuItemId));
  };

  const getCartSubtotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getDeliveryCharge = () => {
    return orderType === 'Delivery' ? 100 : 0;
  };

  const getGrandTotal = () => {
    return getCartSubtotal() + getDeliveryCharge();
  };

  // Sound chime function (built-in offline synth)
  const playConfirmationChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      gain1.gain.setValueAtTime(0.2, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.4);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain2.gain.setValueAtTime(0.25, ctx.currentTime + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc2.start(ctx.currentTime);
      osc2.stop(ctx.currentTime + 0.55);
    } catch (e) {
      console.log(e);
    }
  };

  // Trigger checkout. For Table orders, pays with Cash. For Delivery orders, pays with COD.
  const handleCheckout = () => {
    // Validate inputs
    if (orderType === 'Table' && !selectedTable) {
      alert("Please select your table number first.");
      return;
    }
    if (orderType === 'Delivery') {
      if (!custName || !custPhone || !delivAddress || !delivLocation) {
        alert("Please fill in Name, Phone, Address, and Landmark for Home Delivery.");
        return;
      }
    }

    const payStatus: PaymentStatus = 'Unpaid';
    const method: PaymentMethod = orderType === 'Table' ? 'Cash' : 'COD';

    executePlaceOrder(payStatus, method);
  };

  // Unified Order placement handler that writes to Firestore
  const executePlaceOrder = async (payStatus: PaymentStatus, method: PaymentMethod, txnId?: string) => {
    const sub = getCartSubtotal();
    const charge = getDeliveryCharge();
    const grand = sub + charge;
    const invNo = `KH-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const orderData: Omit<Order, 'id'> = {
      orderType,
      items: cart,
      subtotal: sub,
      deliveryCharge: charge,
      totalAmount: grand,
      status: 'Pending',
      paymentMethod: method,
      paymentStatus: payStatus,
      paymentTxnId: txnId || '',
      invoiceNumber: invNo,
      createdAt: Date.now(),
      specialInstructions: specialInstructions,
      customerName: custName || (orderType === 'Table' ? `Guest @ ${tableName}` : 'Valued Customer')
    };

    if (orderType === 'Table') {
      orderData.tableId = selectedTable || '';
      orderData.tableName = tableName || `Table ${selectedTable}`;
    } else if (orderType === 'Delivery') {
      orderData.deliveryDetails = {
        name: custName,
        phone: custPhone,
        address: delivAddress,
        location: delivLocation,
        deliveryNote: delivNote
      };
    } else if (orderType === 'Pickup') {
      orderData.pickupDetails = {
        name: custName,
        phone: custPhone,
        pickupTime: pickupTime
      };
    }

    try {
      // 1. Add order to Firestore
      const docRef = await addDoc(collection(db, 'orders'), orderData);
      
      // 2. Decrement stocks in Firestore for all items in the cart
      for (const cartItem of cart) {
        const itemRef = doc(db, 'menuItems', cartItem.menuItemId);
        try {
          const itemSnap = await getDoc(itemRef);
          if (itemSnap.exists()) {
            const currentStock = itemSnap.data().stockQuantity || 0;
            const newStock = Math.max(0, currentStock - cartItem.quantity);
            await updateDoc(itemRef, { stockQuantity: newStock });
          }
        } catch (err) {
          console.error("Failed to update stock: ", err);
        }
      }

      // 3. Setup local tracking
      localStorage.setItem('last_order_id', docRef.id);
      setActiveOrderId(docRef.id);
      
      // Play a satisfying chime
      playConfirmationChime();

      // Set for invoice screen overlay
      const completedOrderWithId: Order = { id: docRef.id, ...orderData } as Order;
      setShowInvoiceSlip(completedOrderWithId);

      // Reset local cart
      setCart([]);
      setSpecialInstructions('');
      setIsCartOpen(false);
    } catch (error) {
      console.error("Error creating order: ", error);
      alert("Failed to connect with kitchen. Please call cafe staff.");
    }
  };

  // Filter items based on search query & category selection
  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.categoryId === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'Pending': return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900';
      case 'Accepted': return 'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-900';
      case 'Preparing': return 'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/40 dark:text-orange-200 dark:border-orange-900';
      case 'Ready': return 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900 animate-pulse';
      case 'Completed': return 'bg-stone-100 text-stone-800 border-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:border-stone-800';
      case 'Cancelled': return 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/40 dark:text-red-200 dark:border-red-900';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusProgress = (status: OrderStatus) => {
    switch (status) {
      case 'Pending': return 15;
      case 'Accepted': return 40;
      case 'Preparing': return 70;
      case 'Ready': return 90;
      case 'Completed': return 100;
      case 'Cancelled': return 0;
      default: return 0;
    }
  };

  // Copy full receipt plain text to clipboard
  const handleCopyReceipt = (order: Order) => {
    const itemsList = order.items.map(i => `${i.quantity}x ${i.name} (NPR ${i.price * i.quantity})`).join('\n');
    const invoiceText = `
=== KOFFEE HUB SUNWAL ===
Sunwal, Nawalparasi, Nepal
--------------------------
Invoice No: ${order.invoiceNumber}
Date: ${new Date(order.createdAt).toLocaleString()}
Type: ${order.orderType} Order
${order.tableName ? `Table: ${order.tableName}` : ''}
Customer: ${order.customerName || 'Valued Guest'}
--------------------------
${itemsList}
--------------------------
Subtotal: NPR ${order.subtotal}
Delivery: NPR ${order.deliveryCharge}
Total Paid: NPR ${order.totalAmount}
Payment: ${order.paymentMethod} (${order.paymentStatus})
${order.paymentTxnId ? `Txn ID: ${order.paymentTxnId}` : ''}
Thank you for your order!
==========================
`;
    navigator.clipboard.writeText(invoiceText.trim());
    setCopiedInvoice(true);
    setTimeout(() => setCopiedInvoice(false), 2000);
  };

  return (
    <div id="customer_viewport" className="min-h-screen bg-stone-950 text-stone-100 font-sans flex flex-col max-w-md mx-auto shadow-2xl relative overflow-x-hidden border-x border-stone-850/80">
      
      {/* HEADER */}
      <header id="customer_header" className="bg-stone-900 text-amber-50 p-5 rounded-b-3xl shadow-xl sticky top-0 z-40">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-amber-800 rounded-2xl text-white shadow-inner">
              <Coffee className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-black tracking-tight text-amber-100">Koffee Hub</h1>
              <p className="text-[10px] text-stone-400 font-mono tracking-widest uppercase">Sunwal Branch</p>
            </div>
          </div>
          
          <button 
            id="admin_shortcut"
            onClick={onNavigateToAdmin}
            className="text-[11px] bg-stone-800/80 text-amber-200 hover:bg-amber-800 px-3 py-2 rounded-xl border border-stone-700/60 transition font-bold"
          >
            Staff Portal
          </button>
        </div>

        {/* ORDER METHOD TAB SWITCHER */}
        <div className="grid grid-cols-2 gap-1 bg-stone-950 p-1 rounded-2xl border border-stone-800 text-center mb-3 text-xs font-semibold">
          <button
            onClick={() => { setOrderType('Table'); }}
            className={`py-2 rounded-xl transition flex flex-col items-center gap-1 ${
              orderType === 'Table' 
                ? 'bg-amber-800 text-white shadow-md' 
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span className="text-[10px]">Table Order</span>
          </button>
          
          <button
            onClick={() => { setOrderType('Delivery'); }}
            className={`py-2 rounded-xl transition flex flex-col items-center gap-1 ${
              orderType === 'Delivery' 
                ? 'bg-amber-800 text-white shadow-md' 
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span className="text-[10px]">Home Delivery</span>
          </button>
        </div>

        {/* TABLE SELECTOR OVERLAY FOR SIMULATION */}
        {orderType === 'Table' && (
          selectedTable ? (
            <div className="flex items-center justify-between bg-amber-950/50 p-3 rounded-2xl border border-amber-800/40">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
                <div>
                  <p className="text-[10px] text-amber-200 font-medium">Ordering to Table</p>
                  <p className="text-sm font-black text-white tracking-wide">{tableName || `Table ${selectedTable}`}</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setSelectedTable(null);
                  localStorage.removeItem('last_order_id');
                  setActiveOrderId(null);
                }}
                className="text-[11px] text-amber-300 hover:text-white hover:underline"
              >
                Change Table
              </button>
            </div>
          ) : (
            <div className="bg-amber-950/40 p-4 rounded-2xl border border-amber-900/30">
              <p className="text-xs font-bold mb-2.5 text-center text-amber-100">Scan QR Code or Select Table (1 to 20):</p>
              <div className="grid grid-cols-5 gap-1.5 max-h-24 overflow-y-auto pr-1">
                {tables.length > 0 ? (
                  tables.filter(t => t.status !== 'Inactive').map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTable(t.id)}
                      className="bg-stone-800 hover:bg-amber-800 text-white font-extrabold text-[11px] py-1.5 rounded-xl transition"
                    >
                      T{t.name.replace('Table ', '')}
                    </button>
                  ))
                ) : (
                  Array.from({ length: 20 }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedTable(String(i + 1))}
                      className="bg-stone-800 hover:bg-amber-800 text-white font-extrabold text-[11px] py-1.5 rounded-xl transition"
                    >
                      T{i + 1}
                    </button>
                  ))
                )}
              </div>
            </div>
          )
        )}

        {/* HOME DELIVERY SUB-NOTIFICATION */}
        {orderType === 'Delivery' && (
          <div className="bg-emerald-950/40 p-3 rounded-2xl border border-emerald-900/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-400" />
              <div>
                <p className="text-xs text-white font-bold">Flat Rate Home Delivery</p>
                <p className="text-[10px] text-emerald-300">NPR 100 delivery charges apply</p>
              </div>
            </div>
            <span className="bg-emerald-800/80 text-white font-bold text-[10px] px-2 py-1 rounded-lg">Sunwal Area</span>
          </div>
        )}
      </header>

      {/* MAIN VIEW - If Table selected OR Delivery is chosen */}
      {(orderType !== 'Table' || selectedTable) ? (
        <main id="customer_main" className="flex-1 p-4 pb-24 overflow-y-auto space-y-4">
          
          {/* Active Order Tracker */}
          {activeOrder && (
            <div id="order_tracker" className="bg-stone-900 text-stone-100 p-4 rounded-2xl shadow-xl border border-stone-800 space-y-3">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400 animate-bounce" />
                  <span className="font-bold text-xs text-amber-200 uppercase tracking-widest">Live Order Tracker</span>
                </div>
                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${getStatusColor(activeOrder.status)}`}>
                  {activeOrder.status}
                </span>
              </div>
              
              <div>
                <p className="text-xs text-stone-300 font-medium">
                  Invoice: <span className="font-mono text-white">{activeOrder.invoiceNumber}</span> • NPR {activeOrder.totalAmount}
                </p>
                <div className="w-full bg-stone-950 rounded-full h-1.5 mt-2.5 overflow-hidden">
                  <div 
                    className="bg-amber-500 h-full transition-all duration-500" 
                    style={{ width: `${getStatusProgress(activeOrder.status)}%` }}
                  />
                </div>
              </div>

              <p className="text-xs text-stone-300 bg-stone-950/80 p-2 rounded-xl border border-stone-800/50 italic">
                {activeOrder.status === 'Pending' && '☕ Coffee Hub is verifying your order slot...'}
                {activeOrder.status === 'Accepted' && '👨‍🍳 Cafe has accepted your order! Preps starting.'}
                {activeOrder.status === 'Preparing' && '🔥 Chef is crafting your delicious treats.'}
                {activeOrder.status === 'Ready' && '🔔 Ready! Staff is bringing your order/dispatching.'}
                {activeOrder.status === 'Completed' && '🎉 Completed! Thank you for ordering from Koffee Hub.'}
                {activeOrder.status === 'Cancelled' && '❌ Order cancelled. Please talk to the helpdesk.'}
              </p>
              
              <div className="flex justify-between items-center pt-1 border-t border-stone-800/40 text-xs font-semibold">
                <button 
                  onClick={() => setShowInvoiceSlip(activeOrder)}
                  className="text-amber-400 hover:text-amber-300 flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt / Invoice</span>
                </button>
                <button 
                  onClick={() => {
                    localStorage.removeItem('last_order_id');
                    setActiveOrderId(null);
                  }}
                  className="text-stone-500 hover:text-stone-300"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Search bar */}
          <div id="search_container" className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search coffee, latte, tea, momo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-stone-900 border border-stone-800 text-stone-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-800 text-xs shadow-inner"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Categories */}
          <div id="categories_scroller" className="space-y-2">
            <h2 className="text-[10px] font-black text-stone-400 uppercase tracking-widest px-1">Menu Categories</h2>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none snap-x">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition snap-start ${
                  selectedCategory === 'all' 
                    ? 'bg-amber-800 text-white shadow-lg' 
                    : 'bg-stone-900 border border-stone-800 text-stone-300 hover:bg-stone-850'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>All Specials</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition snap-start ${
                    selectedCategory === cat.id 
                      ? 'bg-amber-800 text-white shadow-lg' 
                      : 'bg-stone-900 border border-stone-800 text-stone-300 hover:bg-stone-850'
                  }`}
                >
                  <IconRenderer name={cat.icon} className="w-3.5 h-3.5" />
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Menu Items List */}
          <div id="menu_items_section" className="space-y-3.5">
            <div className="flex justify-between items-center px-1">
              <h3 className="font-serif text-md font-extrabold text-stone-100">
                {selectedCategory === 'all' ? 'Featured Delights' : categories.find(c => c.id === selectedCategory)?.name}
              </h3>
              <p className="text-[10px] text-stone-300 font-mono font-bold bg-stone-900 border border-stone-800 px-2 py-0.5 rounded-full">{filteredItems.length} items</p>
            </div>

            <div className="space-y-3">
              {filteredItems.map((item) => {
                const inCart = cart.find(c => c.menuItemId === item.id);
                const isOutOfStock = item.stockQuantity <= 0;
                
                return (
                  <motion.div
                    layout
                    key={item.id}
                    onClick={() => { if (item.isAvailable && !isOutOfStock) setSelectedItemDetail(item); }}
                    className={`bg-stone-900 rounded-2xl p-3 shadow-sm border border-stone-800 flex gap-3 cursor-pointer transition relative overflow-hidden ${
                      (!item.isAvailable || isOutOfStock) ? 'opacity-50' : 'hover:border-amber-800/40 hover:shadow-md'
                    }`}
                  >
                    {/* Item Image */}
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-stone-950 flex-shrink-0 relative border border-stone-800">
                      {item.image ? (
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          className="w-full h-full object-cover"
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-stone-900">
                          <Coffee className="w-6 h-6 text-stone-500" />
                        </div>
                      )}
                      
                      {isOutOfStock ? (
                        <div className="absolute inset-0 bg-stone-950/80 flex items-center justify-center">
                          <span className="text-[9px] font-black text-white uppercase tracking-wider bg-red-650 px-1.5 py-1 rounded">Out of Stock</span>
                        </div>
                      ) : !item.isAvailable ? (
                        <div className="absolute inset-0 bg-stone-950/80 flex items-center justify-center">
                          <span className="text-[9px] font-black text-white uppercase tracking-wider bg-stone-700 px-1.5 py-1 rounded">Unavailable</span>
                        </div>
                      ) : null}
                    </div>

                    {/* Item Details */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-1">
                          <h4 className="font-bold text-stone-100 text-xs line-clamp-1">{item.name}</h4>
                          {inCart && (
                            <span className="bg-amber-900/40 text-amber-300 border border-amber-800/25 font-black text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap">
                              {inCart.quantity} in cart
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-400 line-clamp-2 mt-0.5 leading-relaxed">{item.description}</p>
                      </div>

                      <div className="flex justify-between items-end mt-1.5">
                        <div className="flex flex-col">
                          <span className="font-mono text-[9px] text-stone-500 uppercase font-black">Price</span>
                          <span className="font-mono text-xs font-black text-amber-400">Rs. {item.price}</span>
                        </div>
                        
                        {(item.isAvailable && !isOutOfStock) ? (
                          <div className="flex gap-1.5">
                            {/* Stock Indicator badge */}
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-lg flex items-center self-center ${
                              item.stockQuantity <= 5 
                                ? 'bg-red-950/50 text-red-400 font-extrabold border border-red-900/30' 
                                : 'bg-stone-950 text-stone-400 border border-stone-850'
                            }`}>
                              {item.stockQuantity} cups
                            </span>
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToCart(item, 1);
                              }}
                              className="bg-amber-800 hover:bg-amber-900 text-white px-2.5 py-1.5 rounded-xl transition flex items-center gap-1 text-[11px] font-extrabold"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-red-500">Locked</span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {filteredItems.length === 0 && (
                <div className="text-center py-12 bg-stone-900 rounded-2xl border border-dashed border-stone-850">
                  <Coffee className="w-8 h-8 text-stone-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-stone-400">No items match search</p>
                  <p className="text-xs text-stone-500 mt-1">Try other key terms like tea, momo or coffee.</p>
                </div>
              )}
            </div>
          </div>
        </main>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-stone-950">
          <div className="w-16 h-16 bg-amber-950/50 rounded-full flex items-center justify-center text-amber-500 mb-4 animate-bounce border border-amber-900/30">
            <Coffee className="w-8 h-8" />
          </div>
          <h2 className="font-serif text-xl font-bold mb-2 text-stone-100">Scan Table QR Code</h2>
          <p className="text-xs text-stone-400 max-w-xs mb-6">
            Please scan the QR code printed on your cafe table to order without login, or select simulated table in the header menu.
          </p>
          <div className="w-full bg-stone-900 p-4 rounded-3xl border border-stone-850 shadow-sm space-y-4">
            <p className="text-xs font-bold text-amber-500 uppercase tracking-wider">Test QR Simulators</p>
            <div className="grid grid-cols-4 gap-2">
              {tables.filter(t => t.status !== 'Inactive').length > 0 ? (
                tables.filter(t => t.status !== 'Inactive').map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTable(t.id)}
                    className="bg-stone-950 hover:bg-amber-800 text-white font-bold text-[10px] py-2 rounded-xl transition border border-stone-850"
                  >
                    Table {t.name.replace('Table ', '')}
                  </button>
                ))
              ) : (
                Array.from({ length: 20 }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedTable(String(i + 1))}
                    className="bg-stone-950 hover:bg-amber-800 text-white font-bold text-[10px] py-2 rounded-xl transition border border-stone-850"
                  >
                    Table {i + 1}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* FLOATING BASKET TRIGGER */}
      {(orderType !== 'Table' || selectedTable) && cart.length > 0 && !isCartOpen && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-sm px-4 z-30">
          <button
            id="floating_cart_btn"
            onClick={() => setIsCartOpen(true)}
            className="w-full bg-stone-900 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between border border-stone-800 hover:bg-stone-950 transition active:scale-95"
          >
            <div className="flex items-center gap-3">
              <div className="relative p-1 bg-amber-900 rounded-lg">
                <ShoppingBag className="w-5 h-5 text-white" />
                <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-white font-black text-[10px] w-4.5 h-4.5 rounded-full flex items-center justify-center">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
              </div>
              <div className="text-left">
                <p className="text-[10px] text-stone-400">Review order basket</p>
                <p className="text-xs font-bold">{cart.length} delicacies selected</p>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-extrabold bg-stone-800 px-2 py-1 rounded-lg">
                NPR {getGrandTotal()}
              </span>
              <ChevronRight className="w-4 h-4 text-amber-400" />
            </div>
          </button>
        </div>
      )}

      {/* BASKET DRAWER */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="absolute inset-0 bg-black z-50 rounded-3xl"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              className="absolute bottom-0 inset-x-0 bg-stone-900 rounded-t-3xl shadow-2xl z-50 max-h-[90%] flex flex-col text-stone-100 border-t border-stone-800"
            >
              <div className="p-4 border-b border-stone-800 flex justify-between items-center bg-stone-950/80 rounded-t-3xl">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-amber-500" />
                  <h3 className="font-serif font-black text-sm text-stone-100">Your Basket</h3>
                  <span className="bg-amber-950/50 text-amber-300 border border-amber-800/25 text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {orderType === 'Table' ? (tableName || `Table ${selectedTable}`) : 'Home Delivery'}
                  </span>
                </div>
                <button 
                  onClick={() => setIsCartOpen(false)}
                  className="p-1 bg-stone-800 hover:bg-stone-750 rounded-full text-stone-400 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Cart Items */}
                <div className="space-y-2">
                  {cart.map((item) => (
                    <div key={item.menuItemId} className="flex gap-3 bg-stone-950/60 p-2.5 rounded-xl border border-stone-850">
                      <img 
                        src={item.image} 
                        alt={item.name} 
                        className="w-12 h-12 rounded-lg object-cover bg-stone-900 border border-stone-800"
                      />
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-stone-100 line-clamp-1">{item.name}</h4>
                          <p className="text-[10px] text-stone-400 font-mono">NPR {item.price} each</p>
                        </div>
                        
                        <div className="flex justify-between items-center mt-1">
                          <div className="flex items-center gap-2 bg-stone-900 border border-stone-800 rounded-lg px-1.5 py-0.5">
                            <button 
                              onClick={() => handleUpdateCartQuantity(item.menuItemId, -1)}
                              className="text-stone-400 hover:text-amber-400 p-0.5"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono text-xs font-bold text-stone-100">{item.quantity}</span>
                            <button 
                              onClick={() => handleUpdateCartQuantity(item.menuItemId, 1)}
                              className="text-stone-400 hover:text-amber-400 p-0.5"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          
                          <button 
                            onClick={() => handleRemoveFromCart(item.menuItemId)}
                            className="text-stone-400 hover:text-red-500 p-1 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* DYNAMIC FORMS BASED ON ORDER MODE */}
                <div className="space-y-3 pt-3 border-t border-stone-800">
                  <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">Customer Details</p>
                  
                  {/* Common Name/Phone */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-stone-400 block mb-1">Your Name</label>
                      <input 
                        type="text" 
                        placeholder="John Doe" 
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800"
                        required={orderType !== 'Table'}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-stone-400 block mb-1">Phone Number</label>
                      <input 
                        type="tel" 
                        placeholder="98XXXXXXXX" 
                        value={custPhone}
                        onChange={(e) => setCustPhone(e.target.value)}
                        className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800"
                        required={orderType !== 'Table'}
                      />
                    </div>
                  </div>

                  {/* Delivery Specific Fields */}
                  {orderType === 'Delivery' && (
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-stone-400 block mb-1">Home Delivery Address</label>
                        <input 
                          type="text" 
                          placeholder="E.g., Ward 4, Sunwal Bazaar" 
                          value={delivAddress}
                          onChange={(e) => setDelivAddress(e.target.value)}
                          className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-400 block mb-1">Location Landmark / Note</label>
                        <input 
                          type="text" 
                          placeholder="E.g., Near Sunwal High School, yellow gate" 
                          value={delivLocation}
                          onChange={(e) => setDelivLocation(e.target.value)}
                          className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-400 block mb-1">Delivery Instruction (Optional)</label>
                        <input 
                          type="text" 
                          placeholder="E.g., Leave with security, knock quietly" 
                          value={delivNote}
                          onChange={(e) => setDelivNote(e.target.value)}
                          className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800"
                        />
                      </div>
                    </div>
                  )}

                  {/* Kitchen Special Instructions */}
                  <div>
                    <label className="text-[10px] font-bold text-stone-400 block mb-1">Special Chef Note (Optional)</label>
                    <textarea 
                      placeholder="E.g., Medium hot, no garlic in momo, extra sugar..." 
                      rows={1}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-stone-950 border border-stone-850 rounded-xl text-stone-100 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-800 resize-none"
                    />
                  </div>
                </div>

                {/* FIXED PAYMENT METHOD DISPLAY */}
                <div className="space-y-2 pt-3 border-t border-stone-800">
                  <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">Payment Method</p>
                  {orderType === 'Table' ? (
                    <div className="p-3 bg-stone-950 border border-stone-850 rounded-xl flex items-center gap-2.5">
                      <div className="p-1.5 bg-amber-900/40 text-amber-400 rounded-lg">
                        <Coffee className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs text-white font-bold">Cash Payment (Pay at Counter)</p>
                        <p className="text-[10px] text-stone-400">Enjoy dining. Pay at reception desk after meals.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-stone-950 border border-stone-850 rounded-xl flex items-center gap-2.5">
                      <div className="p-1.5 bg-emerald-900/40 text-emerald-400 rounded-lg">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs text-white font-bold">Cash on Delivery (COD)</p>
                        <p className="text-[10px] text-stone-400">Pay cash in hand when your order is delivered.</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* PRICING BREAKDOWN */}
                <div className="bg-stone-950 p-3.5 rounded-2xl space-y-1.5 border border-stone-850 text-xs">
                  <div className="flex justify-between text-stone-400">
                    <span>Items Total</span>
                    <span>Rs. {getCartSubtotal()}</span>
                  </div>
                  {orderType === 'Delivery' && (
                    <div className="flex justify-between text-stone-400">
                      <span>Delivery Charge</span>
                      <span>Rs. 100</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-100 font-extrabold pt-1 border-t border-stone-850">
                    <span>Total Bill</span>
                    <span className="font-mono text-sm text-amber-400">NPR {getGrandTotal()}</span>
                  </div>
                </div>
              </div>

              {/* Order Placement Summary & Action Button */}
              <div className="p-4 bg-stone-950 border-t border-stone-800">
                <button
                  id="place_order_btn"
                  onClick={handleCheckout}
                  className="w-full bg-amber-800 hover:bg-amber-900 text-white font-extrabold py-3.5 px-4 rounded-2xl transition shadow-lg active:scale-[0.98] flex items-center justify-center gap-2 text-xs"
                >
                  <Coffee className="w-4 h-4" />
                  <span>Send Instant Order to Kitchen</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* DETAILED ITEM DETAILS POPUP */}
      <AnimatePresence>
        {selectedItemDetail && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedItemDetail(null)}
              className="absolute inset-0 bg-black z-50 rounded-3xl"
            />
            <motion.div
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 30, opacity: 0 }}
              className="absolute inset-x-4 top-1/2 -translate-y-1/2 bg-stone-900 rounded-3xl overflow-hidden shadow-2xl z-50 flex flex-col border border-stone-800"
            >
              <div className="h-44 w-full relative bg-stone-850">
                {selectedItemDetail.image ? (
                  <img 
                    src={selectedItemDetail.image} 
                    alt={selectedItemDetail.name} 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-stone-800">
                    <Coffee className="w-10 h-10 text-stone-400" />
                  </div>
                )}
                <button 
                  onClick={() => setSelectedItemDetail(null)}
                  className="absolute top-3 right-3 p-1.5 bg-black/60 text-white hover:bg-black/80 rounded-full transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 flex-1 text-left">
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-serif text-base font-black text-stone-100 leading-tight">{selectedItemDetail.name}</h3>
                  <div className="text-right">
                    <span className="font-mono text-sm font-black text-amber-400">Rs. {selectedItemDetail.price}</span>
                    <span className="block text-[9px] text-stone-400 uppercase font-bold">NPR Currency</span>
                  </div>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">{selectedItemDetail.description}</p>
                
                <div className="flex gap-2">
                  {selectedItemDetail.prepTime && (
                    <div className="flex items-center gap-1.5 text-[10px] text-amber-300 bg-amber-950/40 px-2.5 py-1 rounded-lg font-bold border border-amber-900/35">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      <span>Est: {selectedItemDetail.prepTime} mins</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-stone-300 bg-stone-950 px-2.5 py-1 rounded-lg font-bold border border-stone-850">
                    <span>Stock: {selectedItemDetail.stockQuantity} remaining</span>
                  </div>
                </div>
                
                <button
                  onClick={() => handleAddToCart(selectedItemDetail, 1)}
                  className="w-full bg-amber-800 hover:bg-amber-900 text-white font-extrabold py-3 rounded-2xl mt-4 transition text-xs flex items-center justify-center gap-2 shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add to Order Basket</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>


      {/* HIGH-FIDELITY DIGITAL INVOICE SLIP (BILLING MODULE) */}
      <AnimatePresence>
        {showInvoiceSlip && (
          <div className="absolute inset-0 bg-stone-950/90 z-50 rounded-3xl flex flex-col p-4 justify-center">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-stone-100 max-h-[90%] max-w-sm mx-auto w-full text-stone-800"
            >
              {/* Receipt Header Banner */}
              <div className="p-4 bg-stone-900 text-amber-50 text-center flex justify-between items-center">
                <span className="font-extrabold text-xs tracking-wider uppercase font-serif">
                  ☕ Digital Bill Invoice
                </span>
                <button 
                  onClick={() => setShowInvoiceSlip(null)}
                  className="p-1 bg-stone-800 hover:bg-stone-700 rounded-full text-stone-400 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Paper Bill Design Container */}
              <div id="printable_bill_content" className="p-5 flex-1 overflow-y-auto space-y-4 font-mono text-xs text-left bg-stone-50 text-stone-900">
                
                {/* Logo & Cafe details */}
                <div className="text-center space-y-1">
                  <h3 className="font-serif font-black text-sm tracking-tight">KOFFEE HUB SUNWAL</h3>
                  <p className="text-[10px] text-stone-500">Sunwal Chowk, Nawalparasi, Nepal</p>
                  <p className="text-[9px] text-stone-400">Phone: 078-570123 • PAN: 601239851</p>
                </div>

                <div className="border-t border-dashed border-stone-300 pt-2 space-y-1 text-[10px] text-stone-600">
                  <div className="flex justify-between">
                    <span>Invoice No:</span>
                    <span className="font-bold text-stone-900">{showInvoiceSlip.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date & Time:</span>
                    <span>{new Date(showInvoiceSlip.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Order Type:</span>
                    <span className="font-bold">{showInvoiceSlip.orderType}</span>
                  </div>
                  {showInvoiceSlip.tableName && (
                    <div className="flex justify-between text-stone-950 font-bold">
                      <span>Table No:</span>
                      <span>{showInvoiceSlip.tableName}</span>
                    </div>
                  )}
                  {showInvoiceSlip.customerName && (
                    <div className="flex justify-between">
                      <span>Customer:</span>
                      <span>{showInvoiceSlip.customerName}</span>
                    </div>
                  )}
                  {showInvoiceSlip.deliveryDetails && (
                    <div className="border-t border-stone-200/50 mt-1 pt-1 space-y-0.5 text-[9px]">
                      <p className="font-bold">Delivery Address:</p>
                      <p>{showInvoiceSlip.deliveryDetails.address}</p>
                      <p className="text-stone-500">Landmark: {showInvoiceSlip.deliveryDetails.location}</p>
                      <p className="text-stone-500">Phone: {showInvoiceSlip.deliveryDetails.phone}</p>
                    </div>
                  )}
                  {showInvoiceSlip.pickupDetails && (
                    <div className="border-t border-stone-200/50 mt-1 pt-1 space-y-0.5 text-[9px]">
                      <p className="font-bold">Estimated Pickup:</p>
                      <p>Time: {showInvoiceSlip.pickupDetails.pickupTime}</p>
                    </div>
                  )}
                </div>

                {/* Ordered items list */}
                <div className="border-t border-dashed border-stone-300 pt-2.5">
                  <p className="font-bold text-[10px] text-stone-500 uppercase tracking-widest mb-1">Itemized bill</p>
                  <div className="space-y-1 text-[10px]">
                    <div className="flex justify-between text-stone-400 border-b border-stone-200 pb-1 text-[9px]">
                      <span>Item Descr.</span>
                      <div className="flex gap-6">
                        <span>Qty</span>
                        <span>Amount</span>
                      </div>
                    </div>
                    {showInvoiceSlip.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-stone-800 py-0.5">
                        <span className="truncate max-w-[150px]">{it.name}</span>
                        <div className="flex gap-8">
                          <span>{it.quantity}</span>
                          <span>Rs. {it.price * it.quantity}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Calculations */}
                <div className="border-t border-dashed border-stone-300 pt-2 space-y-1 text-[10px]">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>Rs. {showInvoiceSlip.subtotal}</span>
                  </div>
                  {showInvoiceSlip.deliveryCharge > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Delivery Charge:</span>
                      <span>Rs. {showInvoiceSlip.deliveryCharge}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-900 font-extrabold text-xs pt-1.5 border-t border-stone-200">
                    <span>Grand Total:</span>
                    <span>Rs. {showInvoiceSlip.totalAmount}</span>
                  </div>
                </div>

                {/* Payment status badge */}
                <div className="border-t border-dashed border-stone-300 pt-2.5 text-center space-y-1.5">
                  <p className="text-[10px] text-stone-500 uppercase font-bold">Payment Status</p>
                  <div className="flex justify-center gap-1.5 items-center">
                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase border ${
                      showInvoiceSlip.paymentStatus === 'Paid' 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}>
                      {showInvoiceSlip.paymentStatus === 'Paid' ? `PAID via ${showInvoiceSlip.paymentMethod}` : `COD - UNPAID`}
                    </span>
                  </div>
                  {showInvoiceSlip.paymentTxnId && (
                    <p className="text-[9px] text-stone-400 font-mono">
                      Ref: {showInvoiceSlip.paymentTxnId}
                    </p>
                  )}
                  
                  <div className="pt-2 text-stone-400 text-[9px] leading-relaxed">
                    <p>Powered by Koffee Hub Digital Ordering</p>
                    <p className="font-serif italic mt-1">"Brewed locally at Sunwal with love!"</p>
                  </div>
                </div>

              </div>

              {/* Action Buttons for Bill */}
              <div className="p-4 bg-stone-50 border-t border-stone-100 flex gap-2">
                <button
                  onClick={() => handleCopyReceipt(showInvoiceSlip)}
                  className="flex-1 py-2.5 bg-white border border-stone-200 text-xs font-bold rounded-xl text-stone-700 hover:bg-stone-50 flex items-center justify-center gap-1.5 shadow-sm transition"
                >
                  {copiedInvoice ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-600" />
                      <span className="text-green-700">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Bill</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    const printableContent = document.getElementById('printable_bill_content')?.innerHTML;
                    if (printableContent) {
                      const printWindow = window.open('', '_blank');
                      if (printWindow) {
                        printWindow.document.write(`
                          <html>
                            <head>
                              <title>Koffee Hub Sunwal - Invoice ${showInvoiceSlip.invoiceNumber}</title>
                              <style>
                                body { font-family: monospace; padding: 20px; max-width: 300px; margin: 0 auto; line-height: 1.4; font-size: 12px; }
                                .text-center { text-align: center; }
                                .flex { display: flex; justify-content: space-between; }
                                .border-t { border-top: 1px dashed #000; margin-top: 10px; padding-top: 10px; }
                                h3 { margin-bottom: 0; }
                              </style>
                            </head>
                            <body>
                              ${printableContent}
                              <script>window.print();</script>
                            </body>
                          </html>
                        `);
                        printWindow.document.close();
                      }
                    }
                  }}
                  className="flex-1 py-2.5 bg-amber-800 text-white hover:bg-amber-950 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 shadow-md transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
