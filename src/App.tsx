import React, { useState, useEffect } from 'react';
import CustomerMenu from './components/CustomerMenu';
import AdminPanel from './components/AdminPanel';
import { seedDatabaseIfEmpty } from './firebase';
import { Coffee, Settings, ChevronRight, Compass, LogIn, ExternalLink } from 'lucide-react';

export default function App() {
  const [currentView, setCurrentView] = useState<'landing' | 'customer' | 'admin'>('landing');
  const [tableId, setTableId] = useState<string | null>(null);

  // Parse URL search parameters for Routing
  useEffect(() => {
    // Run database verification and seeding on application boot
    seedDatabaseIfEmpty();

    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table');
    const viewParam = params.get('view');

    if (tableParam) {
      setTableId(tableParam);
      setCurrentView('customer');
    } else if (viewParam === 'admin') {
      setCurrentView('admin');
    } else {
      setCurrentView('landing');
    }
  }, []);

  // Handle local view transitions
  const navigateToAdmin = () => {
    // Update URL query parameters for routing without full page reload
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'admin');
    url.searchParams.delete('table');
    window.history.pushState({}, '', url);
    setCurrentView('admin');
  };

  const navigateToMenu = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    url.searchParams.delete('table');
    window.history.pushState({}, '', url);
    setTableId(null);
    setCurrentView('landing');
  };

  const handleSelectTableSimulate = (id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('table', id);
    url.searchParams.delete('view');
    window.history.pushState({}, '', url);
    setTableId(id);
    setCurrentView('customer');
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 font-sans">
      
      {currentView === 'landing' && (
        <div className="min-h-screen flex items-center justify-center p-4 bg-stone-900 bg-cover bg-center" style={{ backgroundImage: "linear-gradient(rgba(28, 25, 23, 0.85), rgba(28, 25, 23, 0.95)), url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=1200')" }}>
          <div className="w-full max-w-lg p-8 rounded-3xl bg-stone-950/80 backdrop-blur-md border border-stone-800 text-center space-y-6 text-white shadow-2xl">
            
            <div className="space-y-2">
              <div className="w-16 h-16 bg-amber-800 text-white rounded-2xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-amber-950/40">
                <Coffee className="w-9 h-9" />
              </div>
              <h1 className="font-serif text-3xl font-extrabold tracking-tight text-white">Koffee Hub Sunwal</h1>
              <p className="text-sm text-stone-400 font-medium">Digital QR Code Self-Ordering & Cafe Management</p>
            </div>

            <p className="text-xs text-stone-300 max-w-sm mx-auto leading-relaxed">
              Scan dynamic table QR codes to access our mobile web-menu, place instant orders directly to the kitchen, and monitor preparation status live!
            </p>

            <div className="space-y-3.5 pt-4 text-left">
              {/* Option A: Simulate Scanning Table 1 */}
              <button
                onClick={() => handleSelectTableSimulate('1')}
                className="w-full bg-amber-800 hover:bg-amber-900 text-white p-4 rounded-2xl transition flex items-center justify-between border border-amber-700/30 group active:scale-95 shadow-md shadow-amber-950/20"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-900 rounded-xl">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm tracking-wide">Simulate Guest Scan</h3>
                    <p className="text-[10px] text-amber-200">Enters Table 1 Mobile Web-Menu</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-amber-300 group-hover:translate-x-1 transition" />
              </button>

              {/* Option B: Admin portal */}
              <button
                onClick={navigateToAdmin}
                className="w-full bg-stone-850 hover:bg-stone-800 text-white p-4 rounded-2xl transition flex items-center justify-between border border-stone-800 group active:scale-95"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-stone-900 rounded-xl text-amber-500">
                    <LogIn className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm tracking-wide">Staff & Reception Portal</h3>
                    <p className="text-[10px] text-stone-400">Order management queue & analytics</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-stone-400 group-hover:translate-x-1 transition" />
              </button>
            </div>

            {/* Quick table selector bar */}
            <div className="pt-4 border-t border-stone-800/60 space-y-2.5">
              <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest">Simulate Scanning Other Tables</p>
              <div className="flex justify-center gap-2">
                {['1', '2', '3', '4'].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleSelectTableSimulate(num)}
                    className="bg-stone-900 hover:bg-amber-800 border border-stone-800 hover:border-transparent px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1 text-stone-300 hover:text-white"
                  >
                    <span>Table {num}</span>
                    <ExternalLink className="w-3 h-3 text-stone-500" />
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[10px] text-stone-500 font-medium">
              Made with premium React & Firebase Firestore
            </div>
          </div>
        </div>
      )}

      {currentView === 'customer' && (
        <CustomerMenu 
          tableIdFromUrl={tableId} 
          onNavigateToAdmin={navigateToAdmin} 
        />
      )}

      {currentView === 'admin' && (
        <AdminPanel 
          onNavigateToMenu={navigateToMenu} 
        />
      )}

    </div>
  );
}
