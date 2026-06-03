import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAvRIsrB6tmuE7uGxhs2TqpQI_ekbxNghY",
  authDomain: "swastikrestrobill.firebaseapp.com",
  projectId: "swastikrestrobill",
  storageBucket: "swastikrestrobill.firebasestorage.app",
  messagingSenderId: "595463838512",
  appId: "1:595463838512:web:9299d2573eb5bcf4b586f5",
  measurementId: "G-0YP0DLKLKJ"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function listCustomers() {
  try {
    const snap = await getDocs(collection(db, "customers"));
    const customers = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log("=== CUSTOMERS IN FIRESTORE ===");
    console.log(JSON.stringify(customers, null, 2));
    process.exit(0);
  } catch (err) {
    console.error("Failed to list customers:", err);
    process.exit(1);
  }
}

listCustomers();
