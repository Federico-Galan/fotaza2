const { Sequelize } = require("sequelize");
const pg = require("pg");

require("dotenv").config({ quiet: true });

const DEFAULT_DB_PORT = 5432;

const commonOptions = {
    dialect: "postgres",
    dialectModule: pg,
    logging: false,
    define: {
        timestamps: true,
        underscored: true
    }
};

const getSequelize = () => {
    if (process.env.DATABASE_URL) {
        const dbUrl = new URL(process.env.DATABASE_URL);

        return new Sequelize(
            decodeURIComponent(dbUrl.pathname.slice(1)),
            decodeURIComponent(dbUrl.username),
            decodeURIComponent(dbUrl.password),
            {
                ...commonOptions,
                host: dbUrl.hostname,
                port: Number.parseInt(dbUrl.port, 10) || DEFAULT_DB_PORT,
                dialectOptions: {
                    ssl: {
                        require: true,
                        rejectUnauthorized: false
                    }
                }
            }
        );
    }

    return new Sequelize(
        process.env.DB_NAME,
        process.env.DB_USER,
        process.env.DB_PASSWORD,
        {
            ...commonOptions,
            host: process.env.DB_HOST,
            port: Number.parseInt(process.env.DB_PORT, 10) || DEFAULT_DB_PORT,
            dialectOptions: process.env.DB_SSL === "true"
                ? { ssl: { require: true, rejectUnauthorized: false } }
                : undefined
        }
    );
};

const sequelize = getSequelize();

module.exports = sequelize;
