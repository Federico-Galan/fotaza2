// Función para inicializar valoraciones
function initStarRating(imagenId) {
  const container = document.querySelector(`.star-rating[data-imagen-id="${imagenId}"]`);
  if (!container) return;
  
  const stars = container.querySelectorAll('.star');
  const avgSpan = document.querySelector(`.rating-container[data-imagen-id="${imagenId}"] .average-rating`);
  const totalSpan = document.querySelector(`.rating-container[data-imagen-id="${imagenId}"] .total-votes`);
  const messageSpan = document.querySelector(`.rating-container[data-imagen-id="${imagenId}"] .user-rating-message`);
  
  // Cargar valoración actual
  fetch(`/api/ratings/${imagenId}`)
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        if (avgSpan) avgSpan.textContent = data.promedio || '0';
        if (totalSpan) totalSpan.textContent = data.total || '0';
        
        if (data.userRating) {
          stars.forEach(star => {
            const value = parseInt(star.dataset.value);
            if (value <= data.userRating) {
              star.classList.remove('far');
              star.classList.add('fas');
              star.classList.add('active');
            } else {
              star.classList.remove('fas');
              star.classList.add('far');
              star.classList.remove('active');
            }
          });
        }
      }
    });
  
  // Eventos de las estrellas
  stars.forEach(star => {
    star.addEventListener('mouseenter', () => {
      const value = parseInt(star.dataset.value);
      stars.forEach((s, i) => {
        if (i < value) {
          s.classList.remove('far');
          s.classList.add('fas');
        } else {
          s.classList.remove('fas');
          s.classList.add('far');
        }
      });
    });
    
    star.addEventListener('mouseleave', () => {
      fetch(`/api/ratings/${imagenId}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.userRating) {
            stars.forEach(s => {
              const val = parseInt(s.dataset.value);
              if (val <= data.userRating) {
                s.classList.remove('far');
                s.classList.add('fas');
              } else {
                s.classList.remove('fas');
                s.classList.add('far');
              }
            });
          } else {
            stars.forEach(s => {
              s.classList.remove('fas');
              s.classList.add('far');
            });
          }
        });
    });
    
    star.addEventListener('click', async () => {
      const value = parseInt(star.dataset.value);
      
      try {
        const response = await fetch(`/api/ratings/${imagenId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ puntuacion: value })
        });
        
        const data = await response.json();
        
        if (data.success) {
          stars.forEach(s => {
            const val = parseInt(s.dataset.value);
            if (val <= value) {
              s.classList.remove('far');
              s.classList.add('fas');
              s.classList.add('active');
            } else {
              s.classList.remove('fas');
              s.classList.add('far');
              s.classList.remove('active');
            }
          });
          
          const ratingResponse = await fetch(`/api/ratings/${imagenId}`);
          const ratingData = await ratingResponse.json();
          if (ratingData.success) {
            if (avgSpan) avgSpan.textContent = ratingData.promedio || '0';
            if (totalSpan) totalSpan.textContent = ratingData.total || '0';
          }
          
          if (messageSpan) {
            messageSpan.style.display = 'block';
            messageSpan.innerHTML = `<i class="fas fa-check-circle text-success"></i> ¡Gracias por tu valoración! (${value}/5)`;
            setTimeout(() => {
              messageSpan.style.display = 'none';
            }, 3000);
          }
        } else {
          alert(data.error || 'Error al valorar');
        }
      } catch (error) {
        console.error('Error:', error);
        alert('Error al valorar la imagen');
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
        
        html += `
          <div class="comment-item mb-3 p-3 bg-light rounded" data-comment-id="${comentario.id}">
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <strong>${escapeHtml(comentario.Usuario?.nombre || 'Usuario')}</strong>
                <small class="text-muted ms-2">${fecha}</small>
              </div>
              <div>
                ${!esAutorComentario && userId ? `<button class="btn btn-sm btn-outline-danger report-comment-btn" data-id="${comentario.id}">🚩 Denunciar</button>` : ''}
                ${(esAutorComentario || esDueñoPublicacion) && userId ? `<button class="btn btn-sm btn-outline-danger delete-comment-btn ms-1" data-id="${comentario.id}">🗑️ Eliminar</button>` : ''}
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
      const response = await fetch(`/posts/${postId}/delete`, { method: 'DELETE' });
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
