(function initCollectionsAndFavorites() {
  const favBtn = document.getElementById('toggleFavoriteBtn');
  if (favBtn) {
    favBtn.addEventListener('click', async () => {
      const targetPostId = favBtn.dataset.postId;
      favBtn.disabled = true;
      try {
        const res = await fetch(`/api/favorites/${targetPostId}/toggle`, {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        const data = await res.json();
        if (data.success) {
          if (data.isFavorite) {
            favBtn.classList.remove('btn-outline-warning');
            favBtn.classList.add('btn-warning');
            favBtn.textContent = '💛 En Favoritos';
          } else {
            favBtn.classList.remove('btn-warning');
            favBtn.classList.add('btn-outline-warning');
            favBtn.textContent = '⭐ Guardar en Favoritos';
          }
        } else {
          alert('❌ ' + (data.error || 'No se pudo actualizar Favoritos'));
        }
      } catch (err) {
        alert('Error al actualizar Favoritos');
      } finally {
        favBtn.disabled = false;
      }
    });
  }

  const collectionForm = document.getElementById('collectionForm');
  const collectionSelect = document.getElementById('collectionSelect');
  const newCollectionGroup = document.getElementById('newCollectionGroup');
  const newCollectionInput = document.getElementById('newCollectionName');
  const modalEl = document.getElementById('collectionModal');
  const modalInstance = modalEl && typeof bootstrap !== 'undefined' ? new bootstrap.Modal(modalEl) : null;

  if (collectionSelect && newCollectionGroup) {
    const syncNewField = () => {
      const isNew = collectionSelect.value === '__new__';
      newCollectionGroup.style.display = isNew ? 'block' : 'none';
      if (newCollectionInput) newCollectionInput.required = isNew;
    };
    collectionSelect.addEventListener('change', syncNewField);
    syncNewField();
  }

  if (collectionForm) {
    collectionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetPostId = document.getElementById('collectionPostId')?.value;
      const selectedCol = collectionSelect ? collectionSelect.value : '';
      const nuevaColeccion = selectedCol === '__new__' && newCollectionInput ? newCollectionInput.value.trim() : '';

      if (selectedCol === '__new__' && !nuevaColeccion) {
        alert('Ingresa el nombre de la nueva colección');
        return;
      }

      try {
        const res = await fetch('/api/collections/add-post', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify({
            publicacion_id: targetPostId,
            coleccion_id: selectedCol !== '__new__' ? selectedCol : null,
            nueva_coleccion: nuevaColeccion
          })
        });
        const data = await res.json();
        if (data.success) {
          alert('✅ ' + data.message);
          if (modalInstance) modalInstance.hide();
          location.reload();
        } else {
          alert('❌ ' + (data.error || 'No se pudo guardar en la colección'));
        }
      } catch (err) {
        alert('Error al guardar en la colección');
      }
    });
  }
})();
