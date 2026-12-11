const { createClient } = require('@supabase/supabase-js');

const requiredVariables = [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_STORAGE_BUCKET'
];

const isConfigured = () => requiredVariables.every(v => Boolean(process.env[v]));

const uploadFile = async ({ buffer, mimetype, userId, folder }) => {
    if (!isConfigured()) {
        throw new Error('Supabase Storage no está configurado: verifica SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y SUPABASE_STORAGE_BUCKET');
    }
    if (!buffer) {
        throw new Error('No se recibió el buffer del archivo');
    }

    const extension = mimetype.split('/')[1] || 'jpg';
    const timestamp = Date.now();
    const random = Math.round(Math.random() * 1E9);
    const storagePath = `${folder}/${userId}/${timestamp}-${random}.${extension}`;
    const bucketName = process.env.SUPABASE_STORAGE_BUCKET;

    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimetype });
    formData.append('file', blob, storagePath.split('/').pop());

    const response = await fetch(
        `${process.env.SUPABASE_URL}/storage/v1/object/${bucketName}/${storagePath}`,
        {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
                'apikey': process.env.SUPABASE_SERVICE_ROLE_KEY
            },
            body: formData
        }
    );

    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Supabase Storage error (${response.status}): ${errorBody}`);
    }

    return {
        url: `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucketName}/${storagePath}`,
        storagePath
    };
};

const deleteFile = async (storagePath) => {
    if (!storagePath || !isConfigured()) return;

    const client = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { error } = await client.storage
        .from(process.env.SUPABASE_STORAGE_BUCKET)
        .remove([storagePath]);

    if (error) throw new Error('No se pudo eliminar el archivo de Supabase Storage');
};

module.exports = { uploadFile, deleteFile, isConfigured };
