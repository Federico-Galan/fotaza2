const { sequelize } = require('../models');
require('dotenv').config();

async function initDatabase() {
    try {
        // Probar conexión
        await sequelize.authenticate();
        console.log('✅ Conexión a PostgreSQL establecida correctamente');
        
        // Sincronizar todos los modelos (crea las tablas)
        await sequelize.sync({ force: true });
        console.log('✅ Base de datos sincronizada correctamente');
        
        // Crearmos algunas etiquetas de ejemplo para probar si la tabla se creó correctamente en el dBeaver
        const { Etiqueta } = require('../models');
        const etiquetasEjemplo = ['naturaleza', 'paisaje', 'retrato', 'urbano', 'deportes'];
        
        for (const nombre of etiquetasEjemplo) {
            await Etiqueta.create({ nombre });
        }
        console.log('✅ Etiquetas de ejemplo creadas');
        
        console.log('\n🎉 Base de datos inicializada con éxito!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error al inicializar la base de datos:', error);
        process.exit(1);
    }
}

initDatabase();