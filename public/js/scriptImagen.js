// Función para cargar/actualizar el rating de una imagen en el componente
function loadStarRating(targetImagenId) {
  const container = document.querySelector('.star-rating');
  const ratingContainer = document.querySelector('.rating-container');
  if (!container || !ratingContainer || !targetImagenId) return;

  ratingContainer.dataset.imagenId = targetImagenId;
  container.dataset.imagenId = targetImagenId;

  const stars = container.querySelectorAll('.star');
  const avgSpan = ratingContainer.querySelector('.average-rating');
  const totalSpan = ratingContainer.querySelector('.total-votes');

  const updateStarsDisplay = (rating) => {
    stars.forEach((star, idx) => {
      if (idx < rating) {
        star.textContent = '★';
        star.classList.add('active');
      } else {
        star.textContent = '☆';
        star.classList.remove('active');
      }
    });
  };

  fetch(`/api/ratings/${targetImagenId}`)
    .then(res => {
      if (!res.ok) throw new Error('Error en la respuesta');
      return res.json();
    })
    .then(data => {
      if (data.success) {
        if (avgSpan) avgSpan.textContent = data.promedio || '0';
        if (totalSpan) totalSpan.textContent = data.total || '0';
        updateStarsDisplay(data.userRating || 0);
      }
    })
    .catch(err => {
      console.error('Error al cargar rating:', err);
      if (avgSpan) avgSpan.textContent = '0';
      if (totalSpan) totalSpan.textContent = '0';
      updateStarsDisplay(0);
    });
}

// Función para inicializar valoraciones
function initStarRating(initialImagenId) {
  const container = document.querySelector(`.star-rating[data-imagen-id="${initialImagenId}"]`);
  if (!container) return;
  
  const stars = container.querySelectorAll('.star');
  const ratingContainer = document.querySelector(`.rating-container[data-imagen-id="${initialImagenId}"]`);
  const avgSpan = ratingContainer ? ratingContainer.querySelector('.average-rating') : null;
  const totalSpan = ratingContainer ? ratingContainer.querySelector('.total-votes') : null;
  const messageSpan = ratingContainer ? ratingContainer.querySelector('.user-rating-message') : null;
  const isAuthor = esDueñoPublicacion === true || esDueñoPublicacion === 'true';
  // Verificar si el usuario está logueado
  const isLoggedIn = typeof userId !== 'undefined' && userId !== null && userId !== 'null';

  // Cargar valoración actual
  loadStarRating(initialImagenId);
    
  // Si NO está logueado, mostrar mensaje y deshabilitar estrellas
  if (!isLoggedIn) {
    stars.forEach(star => {
      star.style.cursor = 'not-allowed';
      star.style.opacity = '0.5';
      star.title = 'Inicia sesión para valorar';
    });
    
    if (messageSpan) {
      messageSpan.style.display = 'block';
      messageSpan.innerHTML = '<span style="color: #ffc107;">⭐ Inicia sesión para poder valorar esta imagen</span>';
    }
    return;
  }
  
  // Si es el autor de la publicación
  if (isAuthor) {
    stars.forEach(star => {
      star.style.cursor = 'not-allowed';
      star.style.opacity = '0.5';
      star.title = 'No puedes valorar tu propia imagen';
    });
    return;
  }
  
  // Función para actualizar estrellas
  function updateStarsDisplay(rating) {
    stars.forEach((star, idx) => {
      if (idx < rating) {
        star.textContent = '★';
        star.classList.add('active');
      } else {
        star.textContent = '☆';
        star.classList.remove('active');
      }
    });
  }
  
  // Eventos de las estrellas (siempre leen el data-imagen-id actual del carrusel)
  stars.forEach((star, index) => {
    const value = index + 1;
    
    star.addEventListener('mouseenter', () => {
      stars.forEach((s, idx) => {
        s.textContent = idx < value ? '★' : '☆';
      });
    });
    
    star.addEventListener('mouseleave', () => {
      const currentImgId = container.dataset.imagenId;
      fetch(`/api/ratings/${currentImgId}`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.success && data.userRating) {
            updateStarsDisplay(data.userRating);
          } else {
            stars.forEach(s => s.textContent = '☆');
          }
        })
        .catch(() => stars.forEach(s => s.textContent = '☆'));
    });
    
    star.addEventListener('click', async () => {
      const currentImgId = container.dataset.imagenId;
      try {
        const response = await fetch(`/api/ratings/${currentImgId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ puntuacion: value })
        });
        
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            alert('🔐 Debes iniciar sesión para valorar imágenes');
            window.location.href = '/login';
            return;
          }
          const errorText = await response.text();
          throw new Error(errorText || 'Error en la solicitud');
        }
        
        const data = await response.json();
        
        if (data.success) {
          updateStarsDisplay(value);
          
          const ratingResponse = await fetch(`/api/ratings/${currentImgId}`);
          const ratingData = await ratingResponse.json();
          if (ratingData.success) {
            if (avgSpan) avgSpan.textContent = ratingData.promedio || '0';
            if (totalSpan) totalSpan.textContent = ratingData.total || '0';
          }
          
          if (messageSpan) {
            messageSpan.style.display = 'block';
            messageSpan.innerHTML = `<span style="color: #28a745;">✔ ¡Gracias por tu valoración! (${value}/5)</span>`;
            setTimeout(() => {
              messageSpan.style.display = 'none';
            }, 3000);
          }
        } else {
          alert(data.error || 'Error al valorar');
          if (data.error && data.error.includes('sesión')) {
            window.location.href = '/login';
          }
        }
      } catch (error) {
        console.error('Error:', error);
        if (error.message.includes('redirect') || error.message.includes('login')) {
          alert('🔐 Debes iniciar sesión para valorar imágenes');
          window.location.href = '/login';
        } else {
          alert('Error al valorar la imagen. Intenta nuevamente.');
        }
      }
    });
  });
}

// Inicializar valoraciones para cada imagen
document.querySelectorAll('.rating-container').forEach(container => {
  const imgId = container.dataset.imagenId;
  if (imgId) initStarRating(imgId);
});

// Función para cargar comentarios
async function loadComments() {
  if (!imagenId) {
    document.getElementById('commentsList').innerHTML = '<p class="text-muted">No hay imágenes para comentar</p>';
    return;
  }
  
  try {
    const response = await fetch(`/api/comments/${imagenId}`);
    const data = await response.json();
    
    const commentsList = document.getElementById('commentsList');
    
    if (data.success && data.comentarios) {
      if (data.comentarios.length === 0) {
        commentsList.innerHTML = '<p class="text-muted text-center">No hay comentarios aún. ¡Sé el primero!</p>';
        return;
      }
      
      let html = '';
      
      data.comentarios.forEach(comentario => {
        const fecha = new Date(comentario.created_at).toLocaleString();
        const esAutorComentario = userId === comentario.usuario_id;
        const puedeEliminar = esAutorComentario || esDueñoPublicacion || (typeof esAdmin !== 'undefined' && esAdmin);
        
        html += `
          <div class="comment-item mb-3 p-3 bg-light rounded" data-comment-id="${comentario.id}">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <strong>${escapeHtml(comentario.Usuario?.nombre || 'Usuario')}</strong>
                <small class="text-muted ms-2">${fecha}</small>
              </div>
              <div>
                ${!esAutorComentario && userId ? `<button class="btn btn-sm btn-outline-danger report-comment-btn" data-id="${comentario.id}">🚩 Denunciar</button>` : ''}
                ${puedeEliminar && userId ? `<button class="btn btn-sm btn-outline-danger delete-comment-btn ms-1" data-id="${comentario.id}">🗑️ Eliminar</button>` : ''}
              </div>
            </div>
            <p class="mt-2 mb-0">${escapeHtml(comentario.contenido)}</p>
            ${comentario.denunciado && esDueñoPublicacion ? '<small class="text-warning d-block mt-1">⚠️ Este comentario ha sido denunciado</small>' : ''}
          </div>
        `;
      });
      
      commentsList.innerHTML = html;
      attachCommentEvents();
    } else {
      commentsList.innerHTML = '<p class="text-danger">Error al cargar comentarios</p>';
    }
  } catch (error) {
    console.error('Error:', error);
    document.getElementById('commentsList').innerHTML = '<p class="text-danger">Error al cargar comentarios</p>';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function attachCommentEvents() {
  document.querySelectorAll('.delete-comment-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const commentId = btn.dataset.id;
      if (!confirm('¿Eliminar este comentario?')) return;
      
      try {
        const response = await fetch(`/api/comments/${commentId}`, { method: 'DELETE' });
        const data = await response.json();
        if (data.success) {
          loadComments();
        } else {
          alert(data.error);
        }
      } catch (error) {
        alert('Error al eliminar comentario');
      }
    });
  });
  
  document.querySelectorAll('.report-comment-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const commentId = btn.dataset.id;
      const motivo = prompt('¿Motivo de la denuncia?');
      if (!motivo) return;
      
      try {
        const response = await fetch(`/api/comments/${commentId}/report`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ motivo })
        });
        const data = await response.json();
        alert(data.message || (data.success ? 'Comentario denunciado' : data.error));
        if (data.success) {
          loadComments();
        }
      } catch (error) {
        alert('Error al denunciar comentario');
      }
    });
  });
}

// Inicializar
loadComments();

// Sincronizar valoración, comentarios y botón "Me interesa" al cambiar de imagen en el carrusel
const imageCarousel = document.getElementById('imageCarousel');
if (imageCarousel && Array.isArray(imagenes) && imagenes.length > 1) {
  imageCarousel.addEventListener('slid.bs.carousel', (event) => {
    const nuevaImagen = imagenes[event.to];
    if (!nuevaImagen) return;

    imagenId = nuevaImagen.id;
    loadStarRating(imagenId);
    loadComments();

    const meInteresaBtn = document.getElementById('meInteresaActionBtn');
    if (meInteresaBtn) {
      meInteresaBtn.dataset.imagenId = imagenId;
      if (nuevaImagen.licencia === 'copyright') {
        meInteresaBtn.disabled = false;
        meInteresaBtn.classList.remove('btn-secondary');
        meInteresaBtn.classList.add('btn-success');
        meInteresaBtn.textContent = '💚 Me interesa esta imagen';
      } else {
        meInteresaBtn.disabled = true;
        meInteresaBtn.classList.remove('btn-success');
        meInteresaBtn.classList.add('btn-secondary');
        meInteresaBtn.textContent = '🔒 Me interesa (solo con copyright)';
      }
    }
  });
}

const commentForm = document.getElementById('commentForm');
if (commentForm) {
  const textarea = commentForm.querySelector('textarea');
  const charCount = document.getElementById('charCount');
  
  textarea.addEventListener('input', () => {
    charCount.textContent = textarea.value.length;
  });
  
  commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const contenido = textarea.value.trim();
    
    if (!contenido) {
      alert('Escribe un comentario');
      return;
    }
    
    if (!imagenId) {
      alert('No hay imagen seleccionada');
      return;
    }
    
    try {
      const response = await fetch(`/api/comments/${imagenId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contenido })
      });
      const data = await response.json();
      
      if (data.success) {
        textarea.value = '';
        charCount.textContent = '0';
        loadComments();
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert('Error al publicar comentario');
    }
  });
}

const toggleBtn = document.getElementById('toggleCommentsBtn');
if (toggleBtn) {
  toggleBtn.addEventListener('click', async () => {
    try {
      const response = await fetch(`/api/posts/${postId}/toggle-comments`, {
        method: 'POST'
      });
      const data = await response.json();
      if (data.success) {
        location.reload();
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert('Error al cambiar estado de comentarios');
    }
  });
}

const deletePostBtn = document.getElementById('deletePostBtn');
if (deletePostBtn) {
  deletePostBtn.addEventListener('click', async () => {
    if (!confirm('¿Eliminar esta publicación permanentemente?')) return;
    try {
      const response = await fetch(`/posts/${postId}/delete`, {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'XMLHttpRequest' }
      });
      const data = await response.json();
      if (data.success) {
        window.location.href = '/my-posts';
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert('Error al eliminar publicación');
    }
  });
}
