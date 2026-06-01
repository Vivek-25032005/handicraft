import { collection, getDocs, doc, writeBatch, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import dbJson from "../../db.json";

export const migrateDataToFirestore = async () => {
    try {
        console.log("[Migrator] Checking if Cloud Firestore needs to be seeded...");
        // Check if settings document exists
        const settingsSnap = await getDocs(collection(db, "settings"));
        if (!settingsSnap.empty) {
            console.log("[Migrator] Cloud Firestore already populated. Skipping migration.");
            return false;
        }

        console.log("[Migrator] Cloud Firestore is empty. Seeding data from local db.json...");

        const migrateCollection = async (collectionName, items, useOriginalId = true) => {
            console.log(`[Migrator] Seeding collection "${collectionName}" with ${items.length} items...`);
            const batch = writeBatch(db);
            items.forEach((item) => {
                const { id, ...data } = item;
                const docRef = useOriginalId && id 
                    ? doc(db, collectionName, String(id)) 
                    : doc(collection(db, collectionName));
                batch.set(docRef, data);
            });
            await batch.commit();
            console.log(`[Migrator] Finished seeding "${collectionName}"`);
        };

        // 1. Settings
        if (dbJson.settings && dbJson.settings.length > 0) {
            const { id, ...settingsData } = dbJson.settings[0];
            await setDoc(doc(db, "settings", "1"), settingsData);
        }

        // 2. Categories
        if (dbJson.categories && dbJson.categories.length > 0) {
            await migrateCollection("categories", dbJson.categories, true);
        }

        // 3. Menu Items
        if (dbJson.menuItems && dbJson.menuItems.length > 0) {
            await migrateCollection("menuItems", dbJson.menuItems, true);
        }

        // 4. Tables
        if (dbJson.tables && dbJson.tables.length > 0) {
            await migrateCollection("tables", dbJson.tables, true);
        }

        // 5. Staff
        if (dbJson.staff && dbJson.staff.length > 0) {
            await migrateCollection("staff", dbJson.staff, true);
        }

        // 6. Customers
        if (dbJson.customers && dbJson.customers.length > 0) {
            await migrateCollection("customers", dbJson.customers, true);
        }

        // 7. Students
        if (dbJson.students && dbJson.students.length > 0) {
            await migrateCollection("students", dbJson.students, true);
        }

        // 8. Orders
        if (dbJson.orders && dbJson.orders.length > 0) {
            await migrateCollection("orders", dbJson.orders, true);
        }

        console.log("[Migrator] Live Cloud Firestore seeding complete!");
        return true;
    } catch (error) {
        console.error("[Migrator] Cloud Firestore seeding failed:", error);
        return false;
    }
};
