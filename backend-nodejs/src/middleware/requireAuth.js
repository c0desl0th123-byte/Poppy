const { initializeApp, getApps, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const pool = require("../config/database");

function firebaseApp() {
  if (getApps().length > 0) return getApps()[0];
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not configured.");
  return initializeApp({ credential: applicationDefault(), projectId });
}

// Requires a Firebase ID token and replaces any userId in the request body
// with the caller's own database user id.
async function requireAuth(req, res, next) {
  const header = req.get("Authorization") || "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!idToken) {
    return res.status(401).json({ message: "A Firebase sign-in token is required." });
  }

  let decoded;
  try {
    decoded = await getAuth(firebaseApp()).verifyIdToken(idToken);
  } catch (error) {
    if (error?.message?.includes("FIREBASE_PROJECT_ID")) {
      console.error("Firebase Admin is not configured:", error.message);
      return res.status(503).json({ message: "Sign-in verification is temporarily unavailable." });
    }
    return res.status(401).json({ message: "The Firebase sign-in token is invalid or expired." });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id FROM "user" WHERE firebase_uid = $1',
      [decoded.uid],
    );
    if (rows.length === 0) {
      return res.status(403).json({ message: "Create your profile before importing passages." });
    }
    req.firebaseUid = decoded.uid;
    req.dbUserId = rows[0].id;
    if (req.body && typeof req.body === "object") req.body.userId = rows[0].id;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
