# ─────────────────────────────────────────────────────────────────────────────
# Etapa 1: Compilar la app React con Vite
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

# Instalar dependencias primero (capa cacheada si package.json no cambia)
COPY package*.json ./
RUN npm ci --silent

# Copiar código fuente
COPY . .

# VITE_API_URL controla la URL del backend que usa el frontend compilado.
# Si apunta al frontend (mismo host:3000), nginx proxy se encarga del resto.
# Ejemplo: VITE_API_URL=http://localhost:3000  (acceso local)
#          VITE_API_URL=http://192.168.1.100:3000 (acceso desde otros dispositivos)
ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=${VITE_API_URL}

ARG VITE_GOOGLE_MAPS_API_KEY=""
ENV VITE_GOOGLE_MAPS_API_KEY=${VITE_GOOGLE_MAPS_API_KEY}

RUN npm run build

# ─────────────────────────────────────────────────────────────────────────────
# Etapa 2: Servir con Nginx
# ─────────────────────────────────────────────────────────────────────────────
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
