import jwt from "jsonwebtoken";
import { readDb } from "../services/store.js";

const JWT_SECRET = process.env.JWT_SECRET || "getion-electronics-secret";

export function createToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      username: user.username
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Authentification requise." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = readDb();
    const user = db.users.find((entry) => entry.id === payload.sub);
    if (!user) {
      return res.status(401).json({ message: "Utilisateur introuvable." });
    }
    req.user = user;
    next();
  } catch (_error) {
    return res.status(401).json({ message: "Session invalide." });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Acces refuse." });
    }
    next();
  };
}
