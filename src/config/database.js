const { Sequelize } = require("sequelize");
const pg = require("pg");

require("dotenv").config({ quiet: true });

const DEFAULT_DB_PORT = 5432;
const isDatabaseUrlConfigured = Boolean(process.env.DATABASE_URL);
const normalizedDatabaseUrl = (() => {
    if (!isDatabaseUrlConfigured) {
        return null;
    }

    const databaseUrl = new URL(process.env.DATABASE_URL);

    ["sslmode","sslcert","sslkey","sslrootcert"].forEach((parameterName) => {
        databaseUrl.searchParams.delete(parameterName);
    });

    return databaseUrl.toString();
})();

const createSslConfig = () => ({
    require: true,
    rejectUnauthorized: false
});

const shouldUseSsl = isDatabaseUrlConfigured || process.env.DB_SSL === "true";
const commonOptions = {
    dialect: "postgres",
    dialectModule: pg,
    logging: false,
    define: {
        timestamps: true,
        underscored: true
    }
};

if (shouldUseSsl) {
    commonOptions.dialectOptions = {
        ssl: createSslConfig()
    };
}

const sequelize = isDatabaseUrlConfigured
    ? new Sequelize(normalizedDatabaseUrl, commonOptions)
    : new Sequelize(
        process.env.DB_NAME,
        process.env.DB_USER,
        process.env.DB_PASSWORD,
        {
            ...commonOptions,
            host: process.env.DB_HOST,
            port: Number.parseInt(process.env.DB_PORT, 10) || DEFAULT_DB_PORT
        }
    );

module.exports = sequelize;