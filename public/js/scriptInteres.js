// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initMeInteresa();
});

function initMeInteresa() {
    const meInteresaBtn = document.querySelector('.me-interesa-btn');
    
    if (!meInteresaBtn) return;
     
    const interestModal = new bootstrap.Modal(document.getElementById('interestModal'));
    const interestForm = document.getElementById('interestForm');
    const interestImagenId = document.getElementById('interestImagenId');
    const interestMensaje = document.getElementById('interestMensaje');
    
    // Evento para abrir el modal
    meInteresaBtn.addEventListener('click', () => {
        if (meInteresaBtn.disabled) return;
        const imagenId = meInteresaBtn.dataset.imagenId;
        if (interestImagenId) {
            interestImagenId.value = imagenId;
        }
        if (interestMensaje) {
            interestMensaje.value = '';
        }
        interestModal.show();
    });
    
    // Evento para enviar el formulario
    if (interestForm) {
        interestForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const imagenId = interestImagenId ? interestImagenId.value : null;
            const mensaje = interestMensaje ? interestMensaje.value : '';
            
            const submitBtn = interestForm.querySelector('button[type="submit"]');
            const originalText = submitBtn ? submitBtn.textContent : 'Enviar';
            
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Enviando...';
            }
            
            try {
                const response = await fetch(`/api/interests/${imagenId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ mensaje })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    alert('✅ ' + data.message);
                    interestModal.hide();
                    if (interestMensaje) interestMensaje.value = '';
                } else {
                    alert('❌ ' + data.error);
                }
            } catch (error) {
                console.error('Error:', error);
                alert('Error al enviar solicitud');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                }
            }
        });
    }
}