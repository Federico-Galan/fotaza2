const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
require('dotenv').config();

const getPool = () => {
    if (process.env.DATABASE_URL) {
        const dbUrl = new URL(process.env.DATABASE_URL);

        return new Pool({
            host: dbUrl.hostname,
            port: Number.parseInt(dbUrl.port, 10) || 5432,
            database: dbUrl.pathname.slice(1),
            user: decodeURIComponent(dbUrl.username),
            password: decodeURIComponent(dbUrl.password),
            ssl: {
                require: true,
                rejectUnauthorized: false
            }
        });
    }

    return new Pool({
        host: process.env.DB_HOST,
        port: Number.parseInt(process.env.DB_PORT, 10) || 5432,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });
};

const pool = getPool();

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
