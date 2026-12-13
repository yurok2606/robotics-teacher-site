// Both the public site and the editor support older news with a single image.
window.newsPhotos = function newsPhotos(item) {
  const photos = [item.image, ...(Array.isArray(item.images) ? item.images : [])];
  return [...new Set(photos.filter(photo => typeof photo === 'string' && photo.trim()))];
};
