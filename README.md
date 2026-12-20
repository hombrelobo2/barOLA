# 🍻 barOLA

App para pedir tragos en el bar desde el móvil. De la familia [CestaOLA](https://github.com/hombrelobo2/CestaOLA).

- **Pedir:** desplegables grandes de **trago**, **cantidad** y **para quién**. «➕ Nuevo…» al final de cada desplegable añade un trago o un nombre al momento.
- **Pedido compartido:** todos los móviles que abren la web ven el mismo pedido (se refresca cada 3 s), **agrupado por bebida** («2 × Moscato (Rebecca y Monica)»). Cada persona tiene −, + y ✏️ para cambiar bebida, cantidad o nombre; con − en 1 se quita.
- **🍻 Enseñar al barman:** pantalla oscura con letra enorme, agrupada por trago («3 Caña · Ana ×2 · Luis») y la pantalla no se apaga.
- **🗑️ Reset del pedido:** vacía el pedido para todos (pide confirmación). Las listas no se tocan.
- **Listas:** añadir, renombrar y borrar tragos y nombres. Lo que se pide con un nombre o trago nuevo también entra solo.

<p align="center">
  <img src="docs/movil-pedir.png" width="240" alt="Pedir">
  <img src="docs/movil-barman.png" width="240" alt="Pantalla del barman">
</p>

## 📱 Versión para un solo móvil (APK, sin Internet)

En [`movil/`](movil/) hay una versión **individual** como app de Android: funciona sin Internet ni servidor y guarda todo en el teléfono. Descarga: [release «movil»](https://github.com/hombrelobo2/barOLA/releases/tag/movil) → `barOLA-movil.apk`. Instrucciones de instalación en [`movil/README.md`](movil/README.md). No toca la versión de servidor.

## 🐳 Portainer

Igual que CestaOLA: *Stacks → Add stack → Web editor* y pegar [`docker-compose.portainer.yml`](docker-compose.portainer.yml) (o *Repository* con ese archivo). La imagen se construye desde `https://github.com/hombrelobo2/barOLA.git#main`, así que un cambio llega al fusionar en `main` y redesplegar el stack.

| | |
|---|---|
| Puerto | **8010** en la máquina → 8000 en el contenedor (8000 es de CestaOLA y 8080/8443 de Home Dojo) |
| Datos | volumen `barola-datos` → `/data/barola.db` (SQLite) |
| Variables | `TZ`, `PUID`/`PGID` (1000), `BAROLA_DATA` (`/data`). No hace falta ninguna más |

Para publicarla fuera de casa, en Nginx Proxy Manager apuntar el dominio a `http://IP-del-host:8010`.

> No tiene contraseña: quien tenga el enlace puede pedir, resetear y editar las listas.

## 💻 Probar en local

```bash
pip install -r requirements.txt
python wsgi.py          # http://127.0.0.1:8010
pytest -q tests
```

---

Code por Hombrelobo · Software libre GPL-3.0
