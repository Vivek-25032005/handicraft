import { readFileSync } from "fs";
import { resolve } from "path";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");

async function run() {
  console.log("Testing Firestore Rules with token WITHOUT custom claims...");
  const testEnv = await initializeTestEnvironment({
    projectId: "handicraft-mfg-saas-repro",
    firestore: {
      rules,
      host: "127.0.0.1",
      port: 8080
    }
  });

  const uid = "test_user_no_claims";
  const tenantId = "company-marwar-furniture";

  // Setup user doc and tenant doc using admin (rules disabled)
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const adminDb = context.firestore();
    await setDoc(doc(adminDb, "users", uid), {
      uid,
      email: "owner@marwarwoodcrafts.in",
      tenantId,
      role: "Owner"
    });
    await setDoc(doc(adminDb, "tenants", tenantId), {
      id: tenantId,
      companyName: "Marwar Woodcrafts & Inlay Pvt Ltd"
    });
  });

  // Now create an authenticated context WITHOUT tenantId or role custom claims (just like a standard Firebase Auth login)
  const authContext = testEnv.authenticatedContext(uid, {});
  const userDb = authContext.firestore();

  try {
    console.log("Attempting to get /users/" + uid);
    const userDoc = await getDoc(doc(userDb, "users", uid));
    console.log("✓ /users/" + uid + " succeeded:", userDoc.exists());
  } catch (err) {
    console.error("✗ /users/" + uid + " failed:", err.message);
  }

  try {
    console.log("Attempting to get /tenants/" + tenantId);
    const tenantDoc = await getDoc(doc(userDb, "tenants", tenantId));
    console.log("✓ /tenants/" + tenantId + " succeeded:", tenantDoc.exists());
  } catch (err) {
    console.error("✗ /tenants/" + tenantId + " failed:", err.message);
  }

  await testEnv.cleanup();
}

run().catch(console.error);
