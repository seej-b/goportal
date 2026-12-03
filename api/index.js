'use strict';
/* Vercel serverless entry — wraps Express app.
 * In Vercel, process.env.VERCEL=1 triggers DEMO_MODE (in-memory DB).
 * See backend/db.js for DEMO_MODE handling.
 */
const app = require('../backend/server');

// Vercel expects a function handler; Express app is compatible.
module.exports = app;
