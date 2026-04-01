# Getion Stock

Application complete de gestion de boutique electronique avec:

- gestion des produits et categories
- alertes de stock intelligentes
- caisse POS
- generation de facture PDF
- tableau de bord de statistiques
- gestion utilisateurs et roles
- historique des ventes filtre par date
- gestion fournisseurs
- export Excel
- mode hors ligne simple avec file d'attente locale
- sauvegardes automatiques JSON

## Comptes de demonstration

- `admin / admin123`
- `seller / seller123`

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Stockage: JSON local persistant dans `backend/src/data/db.json`

## Demarrage

1. Installer les dependances:

```bash
npm run install:all
```

2. Lancer le backend:

```bash
npm run dev:backend
```

3. Lancer le frontend dans un autre terminal:

```bash
npm run dev:frontend
```

4. Ouvrir l'application:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`

## Structure

- `backend/src/server.js`: API Express
- `backend/src/services/store.js`: persistance locale + backups
- `backend/src/services/invoice.js`: PDF et export Excel
- `frontend/src/App.jsx`: interface principale
- `frontend/src/context/AuthContext.jsx`: session utilisateur
- `frontend/src/services/api.js`: appels API

## Notes

- Le stockage est local pour etre directement executable sans config externe.
- L'architecture est prete a migrer vers MongoDB ou MySQL en remplacant le service `store.js`.
- Le scan code-barres est prepare via saisie/scan clavier et peut etre branche a une librairie camera plus tard.
- L'impression thermique passe par les PDF/factures generees et le navigateur.
