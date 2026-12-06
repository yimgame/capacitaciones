#!/bin/sh
# Arranque del panel. Corre como root SOLO para dejar /data (volumen) y /recursos (carpeta del host) a nombre del
# usuario «panel»: en una instalación nueva Docker los crea como root y el panel no podría crear la base ni guardar
# videos. Después baja a «panel» (sin privilegios) y arranca. Si ya arranca como «panel», no toca nada.
set -e
if [ "$(id -u)" = "0" ]; then
    for d in /data /recursos; do
        mkdir -p "$d"
        [ "$(stat -c %u "$d")" = "1000" ] || chown panel:panel "$d"
    done
    exec setpriv --reuid=panel --regid=panel --init-groups "$@"
fi
exec "$@"
