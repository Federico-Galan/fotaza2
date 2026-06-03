// Denunciar imagen
document.querySelectorAll('.report-image-btn').forEach(btn => {
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const imagenId = btn.dataset.imagenId;
    const motivo = prompt('Motivo de la denuncia:', 'Contenido inapropiado');
    if (!motivo) return;
    
    const descripcion = prompt('Descripción adicional (opcional):', '');
    
    try {
      const response = await fetch(`/api/reports/image/${imagenId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo, descripcion })
      });
      const data = await response.json();
      
      if (response.status === 400) {
        alert(data.error || 'No puedes denunciar la misma imagen más de una vez');
      } else if (data.success) {
        alert('✅ ' + data.message);
      } else {
        alert('❌ ' + data.error);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error al denunciar');
    }
  });
});
