/** Convierte errores del proceso en mensajes que puede mostrar la aplicación. */
export function ytFailureMessage(cmd, output) {
  const detail = String(output || '');
  if (cmd === 'yt-dlp' && /sign in to confirm you[’']re not a bot|sign in to confirm|login required/i.test(detail)) {
    return 'YouTube solicita iniciar sesión para acceder a este contenido. No se pudo completar la operación.';
  }
  return detail || `${cmd} falló`;
}
