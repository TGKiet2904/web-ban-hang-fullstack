export function notFound(req, res) {
  res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found` });
}
export function errorHandler(err, req, res, next) {
  console.error(err);
  if (err.name === 'ZodError') return res.status(400).json({ message: 'Validation failed', errors: err.flatten() });
  if (err.code === 11000) return res.status(409).json({ message: 'Duplicate value', field: Object.keys(err.keyPattern || {})[0] });
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
}
