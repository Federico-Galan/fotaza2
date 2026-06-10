const { Sequelize } = require("sequelize");
const pg = require("pg");

require("dotenv").config();

const DEFAULT_DB_PORT = 5432;
const isDatabaseUrlConfigured = Boolean(process.env.DATABASE_URL);
const normalizedDatabaseUrl = (() => {
    if (!isDatabaseUrlConfigured) {
        return null;
    }

    try {
        const databaseUrl = new URL(process.env.DATABASE_URL);
        
        // Solo eliminar parámetros de certificados específicos
        ["sslcert", "sslkey", "sslrootcert"].forEach((parameterName) => {
            databaseUrl.searchParams.delete(parameterName);
        });
        
        // Asegurar que sslmode esté presente
        if (!databaseUrl.searchParams.has('sslmode')) {
            databaseUrl.searchParams.set('sslmode', 'require');
        }
        
        return databaseUrl.toString();
    } catch (error) {
        console.error("Error parsing DATABASE_URL:", error.message);
        return process.env.DATABASE_URL;
    }
})();

const createSslConfig = () => ({
    require: true,
    rejectUnauthorized: false  // Esto resuelve el error del certificado
});

const shouldUseSsl = isDatabaseUrlConfigured || process.env.DB_SSL === "true";
const commonOptions = {
    dialect: "postgres",
    dialectModule: pg,
    logging: false,
    define: {
        timestamps: true,
        underscored: true
    },
    pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000
    }
};

if (shouldUseSsl) {
    commonOptions.dialectOptions = {
        ssl: createSslConfig()
    };
}

let sequelize;

try {
    if (isDatabaseUrlConfigured) {
        console.log("Connecting via DATABASE_URL");
        sequelize = new Sequelize(normalizedDatabaseUrl, commonOptions);
    } else {
        console.log("Connecting via individual DB parameters");
        sequelize = new Sequelize(
            process.env.DB_NAME,
            process.env.DB_USER,
            process.env.DB_PASSWORD,
            {
                ...commonOptions,
                host: process.env.DB_HOST,
                port: Number.parseInt(process.env.DB_PORT, 10) || DEFAULT_DB_PORT
            }
        );
    }
    
    // Test connection (optional, remove in production for performance)
    // sequelize.authenticate().then(() => console.log("DB connected"));
} catch (error) {
    console.error("Failed to initialize Sequelize:", error.message);
}

module.exports = sequelize;