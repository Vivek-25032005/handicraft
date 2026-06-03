import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, deleteDoc } from "firebase/firestore";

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

async function deleteDummyCustomers() {
  try {
    const snap = await getDocs(collection(db, "customers"));
    let count = 0;
    for (const d of snap.docs) {
      // Firestore doc IDs are 20 chars long; numeric-seeded IDs like "1", "10" are dummy entries
      if (d.id.length <= 5) {
        console.log(`Deleting dummy customer: ${d.data().name} (ID: ${d.id}, Phone: ${d.data().phone})`);
        await deleteDoc(doc(db, "customers", d.id));
        count++;
      }
    }
    console.log(`Deleted ${count} dummy customer records successfully.`);
    process.exit(0);
  } catch (err) {
    console.error("Failed to delete dummy customers:", err);
    process.exit(1);
  }
}

deleteDummyCustomers();
