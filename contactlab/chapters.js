const movie = document.querySelector('.case-hero video');
document.querySelectorAll('[data-seek]').forEach(button => {
  button.addEventListener('click', () => {
    movie.currentTime = Number(button.dataset.seek);
    movie.play().catch(() => movie.focus());
  });
});
