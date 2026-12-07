const fs = require('fs');
const path = require('path');
const express = require('express');

const router = express.Router();

/**
 * Modular route registry: each teammate's feature package drops its own
 * `<module>.routes.js` into `src/routes/`. Mounting conditionally avoids merge
 * conflicts while packages are merged into `develop`.
 */
const ROUTE_MODULES = [
  ['/auth', './auth.routes.js'],
  ['/users', './users.routes.js'],
  ['/categories', './categories.routes.js'],
  ['/events', './events.routes.js'],
  ['/reservations', './reservations.routes.js'],
  ['/tickets', './tickets.routes.js'],
  ['/reviews', './reviews.routes.js'],
  ['/dashboard', './dashboard.routes.js'],
  ['/reports', './reports.routes.js'],
];

for (const [mountPath, relFile] of ROUTE_MODULES) {
  const fullPath = path.join(__dirname, relFile);
  if (fs.existsSync(fullPath)) {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    router.use(mountPath, require(fullPath));
  }
}

module.exports = router;
