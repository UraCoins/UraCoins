# AlDía - Rifas Digitales Colombia
## Product Requirements Document (PRD)

### Fecha de Inicio: 2025-01-08
### Versión: MVP 1.1

---

## 1. Problema Original

AlDía es una app de rifas promocionales digitales donde los usuarios compran tickets numerados para participar por premios en dinero ($1.000.000 COP). El sorteo ocurre cuando se vende el 100% de los tickets. Sistema automático, transparente y simple. Pensada para personas desde 16 años hasta adultos mayores.

---

## 2. User Personas

### Usuario Final (Participante)
- **Demografía**: Colombianos de 16-80+ años
- **Necesidad**: Participar en rifas de forma simple y segura
- **Comportamiento**: Usa smartphone, prefiere UX simple con botones grandes
- **Pain Points**: Desconfianza en sistemas de rifa tradicionales, procesos complicados

### Administrador
- **Rol**: Gestiona sorteos, aprueba pagos y reclamos, monitorea ventas
- **Necesidad**: Dashboard claro para ver métricas y ejecutar sorteos
- **Acceso**: Panel admin con autenticación especial

---

## 3. Requisitos Core (Estáticos)

### Reglas de Negocio
- Precio por ticket: $2.000 COP
- Compra mínima: 3 tickets ($6.000 COP)
- Paquetes con bonos: 10+2, 20+4, 50+7 gratis
- Premio principal: $1.000.000 COP
- Premios por volumen: 1er lugar $100.000, 2do lugar $50.000
- Sorteo automático al llegar al 100% de tickets vendidos
- Countdown de 10 minutos antes del sorteo

### Sistema de Referidos
- Código único por usuario: ALDIA-XXXXXX
- 20 referidos = 1 ticket GRATIS
- Premio mensual: $1.000.000 al top referidor
- Reset mensual del contador

### Requisitos Legales
- Cumplimiento Ley 1581 de 2012 (Colombia)
- Edad mínima: 16 años
- Protección de datos personales
- RNG auditable

---

## 4. Lo Implementado (MVP 1.1)

### Backend (FastAPI + MongoDB)
- [x] Autenticación JWT (registro/login)
- [x] Verificación de teléfono con código SMS (simulado)
- [x] CRUD de sorteos
- [x] Compra de tickets con paquetes y bonos
- [x] RNG auditable con hash SHA256
- [x] Ranking de compradores en tiempo real
- [x] Sistema de reclamo de premios (4 pasos)
- [x] Panel administrativo completo
- [x] Logs de auditoría para RNG
- [x] **Sistema de referidos completo**
- [x] **Pago con Nequi manual (número: 3013375420)**
- [x] **Admin aprobación de pagos**

### Frontend (React + Tailwind)
- [x] Login/Registro con validación de edad
- [x] Verificación de teléfono con OTP
- [x] Home con sorteo activo y progreso
- [x] Compra de tickets con selección de paquetes
- [x] **Flujo de pago Nequi con instrucciones**
- [x] Mis Tickets con historial
- [x] Ranking de top compradores
- [x] Historial de sorteos completados
- [x] Perfil de usuario
- [x] Flujo de reclamo de premio (wizard 4 pasos)
- [x] **Página de referidos (código, compartir, ranking)**
- [x] Panel Admin: Dashboard, Sorteos, Reclamos
- [x] **Admin: Pagos pendientes de aprobación**
- [x] **Admin: Ranking de referidos mensual**
- [x] UI 100% responsive (mobile-first)
- [x] Bottom navigation con "Invitar"
- [x] Diseño accesible con touch targets 44px+
- [x] **Logo con fondo oscuro (sin gris)**

### Pagos
- [x] Nequi manual: Usuario paga a 3013375420, admin aprueba
- [ ] Nequi API (futuro)

---

## 5. Backlog Priorizado

### P0 - Crítico para Producción
- [ ] Integrar Nequi API para validación automática
- [ ] Configurar Twilio para SMS reales
- [ ] Implementar auto-ejecución del sorteo al 100%

### P1 - Importante
- [ ] Notificaciones push en app
- [ ] Historial detallado de transacciones
- [ ] Exportar logs de RNG para auditoría

### P2 - Nice to Have
- [ ] PWA (Progressive Web App) para instalación
- [ ] Modo oscuro
- [ ] Múltiples métodos de pago (PSE, tarjeta)

---

## 6. Próximos Pasos

1. **Pago Nequi**: Actualmente manual con número 3013375420
2. **Testing con usuarios reales** en Colombia
3. **Revisar cumplimiento legal** con abogado colombiano
4. **Implementar auto-ejecución** de sorteos con background worker
5. **Configurar dominio** para links de referidos personalizados

---

## 7. Credenciales de Desarrollo

### Admin de Prueba
- Email: `admin@aldia.co`
- Password: `Admin123!`

### Nequi para Pagos
- Número: `3013375420`
- Titular: `AlDía Rifas`

---

## 8. Arquitectura

```
Frontend (React 19)
    ↓ HTTPS
Backend (FastAPI)
    ↓
MongoDB (Persistencia)
    ↓
Integraciones:
  - Twilio (SMS) [Pendiente config]
  - Nequi (Pagos manuales ✓)
```

---

*Documento actualizado: 2025-01-08*
