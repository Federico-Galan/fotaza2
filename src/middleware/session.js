const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
require('dotenv').config();

const isDatabaseUrlConfigured = Boolean(process.env.DATABASE_URL);

// Normalizar DATABASE_URL: garantizar sslmode
const normalizedDatabaseUrl = (() => {
    if (!isDatabaseUrlConfigured) return null;

    const url = new URL(process.env.DATABASE_URL);

    if (!url.searchParams.has('sslmode')) {
        url.searchParams.set('sslmode', 'require');
    }

    return url.toString();
})();

const pool = isDatabaseUrlConfigured
    ? new Pool({
          connectionString: normalizedDatabaseUrl,
          ssl: {
              require: true,
              rejectUnauthorized: false
          }
      })
    : new Pool({
          host: process.env.DB_HOST,
          port: process.env.DB_PORT || 5432,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME
      });

const sessionMiddleware = session({
    store: new pgSession({
        pool: pool,
        tableName: 'session',
        createTableIfMissing: true
    }),
    secret: process.env.SESSION_SECRET || 'mi_secreto_temporal',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    }
});

module.exports = sessionMiddleware;
