const sequelize = require('../config/database');
const Usuario = require('./Usuario');
const Publicacion = require('./Publicacion');
const Imagen = require('./Imagen');
const Etiqueta = require('./Etiqueta');
const PublicacionEtiqueta = require('./PublicacionEtiqueta');
const Comentario = require('./Comentario');
const Valoracion = require('./Valoracion');
const Denuncia = require('./Denuncia');
const Seguidor = require('./Seguidor');
const Notificacion = require('./Notificacion');
const Coleccion = require('./Coleccion');
const ColeccionPublicacion = require('./ColeccionPublicacion');
const DenunciaComentario = require('./DenunciaComentario');
const DenunciaImagen = require('./DenunciaImagen');
const Interesado = require('./Interesado');

// Relaciones
// Usuario - Publicacion
Usuario.hasMany(Publicacion, { foreignKey: 'usuario_id' });
Publicacion.belongsTo(Usuario, { foreignKey: 'usuario_id' });

// Publicacion - Imagen
Publicacion.hasMany(Imagen, { foreignKey: 'publicacion_id', onDelete: 'CASCADE' });
Imagen.belongsTo(Publicacion, { foreignKey: 'publicacion_id', onDelete: 'CASCADE' });

// Usuario - Comentario
Usuario.hasMany(Comentario, { foreignKey: 'usuario_id' });
Comentario.belongsTo(Usuario, { foreignKey: 'usuario_id' });

// Imagen - Comentario
Imagen.hasMany(Comentario, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Comentario.belongsTo(Imagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });

// Imagen - Valoracion
Imagen.hasMany(Valoracion, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Valoracion.belongsTo(Imagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Usuario.hasMany(Valoracion, { foreignKey: 'usuario_id' });
Valoracion.belongsTo(Usuario, { foreignKey: 'usuario_id' });

// Imagen - Denuncia
Imagen.hasMany(Denuncia, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Denuncia.belongsTo(Imagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Usuario.hasMany(Denuncia, { foreignKey: 'usuario_id' });
Denuncia.belongsTo(Usuario, { foreignKey: 'usuario_id' });

// Publicacion - Etiqueta (muchos a muchos)
Publicacion.belongsToMany(Etiqueta, { through: PublicacionEtiqueta, foreignKey: 'publicacion_id', onDelete: 'CASCADE' });
Etiqueta.belongsToMany(Publicacion, { through: PublicacionEtiqueta, foreignKey: 'etiqueta_id', onDelete: 'CASCADE' });

// Seguidor (auto-relación Usuario)
Usuario.belongsToMany(Usuario, { 
    as: 'Seguidores', 
    through: Seguidor, 
    foreignKey: 'seguido_id', 
    otherKey: 'seguidor_id' 
});
Usuario.belongsToMany(Usuario, { 
    as: 'Seguidos', 
    through: Seguidor, 
    foreignKey: 'seguidor_id', 
    otherKey: 'seguido_id' 
});

// Notificaciones
Usuario.hasMany(Notificacion, { foreignKey: 'usuario_id', as: 'notificaciones' });
Notificacion.belongsTo(Usuario, { foreignKey: 'usuario_id' });
Usuario.hasMany(Notificacion, { foreignKey: 'usuario_origen_id', as: 'notificaciones_enviadas' });
Notificacion.belongsTo(Usuario, { foreignKey: 'usuario_origen_id', as: 'usuario_origen' });

// Colecciones
Usuario.hasMany(Coleccion, { foreignKey: 'usuario_id', onDelete: 'CASCADE' });
Coleccion.belongsTo(Usuario, { foreignKey: 'usuario_id', onDelete: 'CASCADE' });
Coleccion.belongsToMany(Publicacion, { through: ColeccionPublicacion, foreignKey: 'coleccion_id', onDelete: 'CASCADE' });
Publicacion.belongsToMany(Coleccion, { through: ColeccionPublicacion, foreignKey: 'publicacion_id', onDelete: 'CASCADE' });
Coleccion.hasMany(ColeccionPublicacion, { foreignKey: 'coleccion_id', onDelete: 'CASCADE' });
ColeccionPublicacion.belongsTo(Coleccion, { foreignKey: 'coleccion_id', onDelete: 'CASCADE' });
Publicacion.hasMany(ColeccionPublicacion, { foreignKey: 'publicacion_id', onDelete: 'CASCADE' });
ColeccionPublicacion.belongsTo(Publicacion, { foreignKey: 'publicacion_id', onDelete: 'CASCADE' });

// Relaciones de DenunciaComentario
DenunciaComentario.belongsTo(Comentario, { foreignKey: 'comentario_id', onDelete: 'CASCADE' });
DenunciaComentario.belongsTo(Usuario, { foreignKey: 'usuario_id' });
Comentario.hasMany(DenunciaComentario, { foreignKey: 'comentario_id', onDelete: 'CASCADE' });
Usuario.hasMany(DenunciaComentario, { foreignKey: 'usuario_id' });

// Relaciones de DenunciaImagen
DenunciaImagen.belongsTo(Imagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
DenunciaImagen.belongsTo(Usuario, { foreignKey: 'usuario_id' });
Imagen.hasMany(DenunciaImagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });

// Relaciones de Interesado
Imagen.hasMany(Interesado, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Interesado.belongsTo(Imagen, { foreignKey: 'imagen_id', onDelete: 'CASCADE' });
Usuario.hasMany(Interesado, { foreignKey: 'usuario_interesado_id' });
Interesado.belongsTo(Usuario, { foreignKey: 'usuario_interesado_id', as: 'usuario_interesado' });

module.exports = {
    sequelize,
    Usuario,
    Publicacion,
    Imagen,
    Etiqueta,
    PublicacionEtiqueta,
    Comentario,
    Valoracion,
    Denuncia,
    DenunciaComentario, 
    DenunciaImagen,
    Seguidor,
    Notificacion,
    Coleccion,
    ColeccionPublicacion,
    Interesado
};