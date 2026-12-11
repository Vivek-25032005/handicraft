// ─────────────────────────────────────────────────────────────────────────────
// src/services/dbMigrator.js
// ─────────────────────────────────────────────────────────────────────────────
// SAFETY NOTICE:
// In the original restaurant system, this file automatically seeded Cloud
// Firestore from db.json on app boot.
//
// In Handicraft-SaaS, AUTOMATIC STARTUP WRITES ARE PERMANENTLY DISABLED.
// This prevents accidental writes, data overwrites, or unwanted collection creation.
// ─────────────────────────────────────────────────────────────────────────────

export const migrateDataToFirestore = async () => {
    console.warn(
        "[dbMigrator] Automatic Firestore seeding is DISABLED in Handicraft-SaaS to preserve database integrity."
    );
    return false;
};

export default migrateDataToFirestore;
