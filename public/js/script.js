// Denunciar imagen (usa modal Bootstrap si está disponible en la vista)
(function initReportImage() {
  const modalEl = document.getElementById('reportImageModal');
  const formEl = document.getElementById('reportImageForm');
  const imagenIdInput = document.getElementById('reportImagenId');
  const motivoSelect = document.getElementById('reportMotivo');
  const descripcionInput = document.getElementById('reportDescripcion');
  const modalInstance = modalEl && typeof bootstrap !== 'undefined' ? new bootstrap.Modal(modalEl) : null;

  async function sendImageReport(imagenId, motivo, descripcion) {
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
      if (modalInstance) modalInstance.hide();
    } else {
      alert('❌ ' + (data.error || 'Error al denunciar'));
    }
  }

  document.querySelectorAll('.report-image-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const imagenId = btn.dataset.imagenId;

      if (modalInstance && formEl && imagenIdInput) {
        imagenIdInput.value = imagenId;
        if (motivoSelect) motivoSelect.value = '';
        if (descripcionInput) descripcionInput.value = '';
        modalInstance.show();
        return;
      }

      const motivo = prompt('Motivo de la denuncia:', 'Contenido inapropiado');
      if (!motivo || !motivo.trim()) return;
      const descripcion = prompt('Descripción de la denuncia (obligatoria):', '');
      if (!descripcion || !descripcion.trim()) {
        alert('Debes ingresar una descripción para enviar la denuncia.');
        return;
      }

      try {
        await sendImageReport(imagenId, motivo.trim(), descripcion.trim());
      } catch (error) {
        console.error('Error:', error);
        alert('Error al denunciar');
      }
    });
  });

  if (formEl) {
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const imagenId = imagenIdInput ? imagenIdInput.value : '';
      const motivo = motivoSelect ? motivoSelect.value.trim() : '';
      const descripcion = descripcionInput ? descripcionInput.value.trim() : '';

      if (!motivo) {
        alert('Debes seleccionar un motivo.');
        return;
      }
      if (!descripcion) {
        alert('Debes ingresar una descripción.');
        return;
      }

      try {
        await sendImageReport(imagenId, motivo, descripcion);
      } catch (error) {
        console.error('Error:', error);
        alert('Error al denunciar');
      }
    });
  }
})();
