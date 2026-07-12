import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyBiP3LUt5xXypDsiqQocRr0vp-iaKpduIk",
  authDomain: "tensile-math-8gtt6.firebaseapp.com",
  projectId: "tensile-math-8gtt6",
  storageBucket: "tensile-math-8gtt6.firebasestorage.app",
  messagingSenderId: "212716598723",
  appId: "1:212716598723:web:7431715685e3003b03b976",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Retrieve Firestore for custom database ID
export const db = getFirestore(app, "ai-studio-fd08efce-72ed-49a9-b0ef-5c5d1f27e7f3");

export const auth = getAuth(app);

// Seed function to populate default items and tables if they do not exist
import { DEFAULT_CATEGORIES, DEFAULT_MENU_ITEMS } from './data/defaultMenu';

export async function seedDatabaseIfEmpty() {
  try {
    const categoriesCol = collection(db, 'categories');
    const categoriesSnap = await getDocs(categoriesCol);
    
    if (categoriesSnap.empty) {
      console.log('Seeding categories...');
      for (const cat of DEFAULT_CATEGORIES) {
        await setDoc(doc(db, 'categories', cat.id), cat);
      }
    }

    const menuCol = collection(db, 'menuItems');
    const menuSnap = await getDocs(menuCol);
    if (menuSnap.empty && DEFAULT_MENU_ITEMS.length > 0) {
      console.log('Seeding menu items...');
      for (const item of DEFAULT_MENU_ITEMS) {
        await setDoc(doc(db, 'menuItems', item.id), item);
      }
    }

    const tablesCol = collection(db, 'tables');
    const tablesSnap = await getDocs(tablesCol);
    if (tablesSnap.empty) {
      console.log('Seeding default tables (1 to 20)...');
      const defaultTables = Array.from({ length: 20 }, (_, i) => ({
        id: String(i + 1),
        name: `Table ${i + 1}`,
        number: i + 1,
        createdAt: Date.now(),
        status: 'Active' as const,
        qrUrl: `${window.location.origin}${window.location.pathname}?table=${i + 1}`
      }));
      for (const table of defaultTables) {
        await setDoc(doc(db, 'tables', table.id), table);
      }
    }
    console.log('Database verification/seeding completed successfully.');
  } catch (error) {
    console.error('Error seeding database: ', error);
  }
}

// Global deep reset of database
export async function clearAndResetDatabase() {
  try {
    console.log('Wiping database...');
    
    // 1. Delete all previous orders
    const ordersSnap = await getDocs(collection(db, 'orders'));
    for (const d of ordersSnap.docs) {
      await deleteDoc(doc(db, 'orders', d.id));
    }

    // 2. Delete all menu items
    const menuSnap = await getDocs(collection(db, 'menuItems'));
    for (const d of menuSnap.docs) {
      await deleteDoc(doc(db, 'menuItems', d.id));
    }

    // 3. Delete all tables
    const tablesSnap = await getDocs(collection(db, 'tables'));
    for (const d of tablesSnap.docs) {
      await deleteDoc(doc(db, 'tables', d.id));
    }

    // 4. Delete all categories
    const catSnap = await getDocs(collection(db, 'categories'));
    for (const d of catSnap.docs) {
      await deleteDoc(doc(db, 'categories', d.id));
    }

    console.log('All previous collections deleted. Re-seeding tables and categories...');
    
    // Seed standard categories
    for (const cat of DEFAULT_CATEGORIES) {
      await setDoc(doc(db, 'categories', cat.id), cat);
    }

    // Seed 20 tables with active status
    const defaultTables = Array.from({ length: 20 }, (_, i) => ({
      id: String(i + 1),
      name: `Table ${i + 1}`,
      number: i + 1,
      createdAt: Date.now(),
      status: 'Active' as const,
      qrUrl: `${window.location.origin}${window.location.pathname}?table=${i + 1}`
    }));
    
    for (const table of defaultTables) {
      await setDoc(doc(db, 'tables', table.id), table);
    }

    console.log('Database reset & wipe successfully completed.');
    return true;
  } catch (e) {
    console.error('Database reset failed: ', e);
    throw e;
  }
}
