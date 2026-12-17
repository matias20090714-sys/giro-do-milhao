# Arquitectura para Casino Online en Brasil (Del MVP Demo a Producción Regulada)

Este proyecto (`TigreBet.br`) es un **MVP funcional en modo demostración** que implementa el flujo completo de usuario en portugués brasileño (`pt-BR`), validación algorítmica de CPF, billetera en BRL (`R$`), simulación de depósito/retiro vía PIX y un slot 3x3 estilo **Fortune Tiger ("Tigre da Sorte")** con RNG ejecutado en el servidor y ledger atómico.

---

## 1. Qué incluye este MVP (Local Sandbox)
- **Frontend Next.js + React + Tailwind**: Lobby en `pt-BR`, juego interactivo 3x3 con palanca mecánica, carretes animados, 5 líneas de pago, comodín (Wild), multiplicador `10x` de tablero completo y bono **Carta da Sorte (Respin)**, además de audio sintetizado vía Web Audio API.
- **Backend Node.js (App Router API Routes)**:
  - `POST /api/slot/spin`: RNG criptográfico en servidor (`crypto.randomInt`), verificación atómica de saldo en SQLite (`BEGIN IMMEDIATE`), cálculo de líneas y registro en `game_rounds` + `transactions`.
  - `POST /api/wallet/pix/deposit` y `POST /api/wallet/pix/confirm`: generación de QR Code PIX EMVCo + confirmación simulada respetando límite diario de depósito.
  - `POST /api/wallet/pix/withdraw`: verificación de KYC aprobado + validación de llave PIX vinculada al CPF.
  - `POST /api/auth/*` y `POST /api/kyc`: registro con validación de dígito verificador del CPF y mayoría de edad (18+).
- **Base de datos**: SQLite integrado (`node:sqlite`) para ejecución inmediata sin dependencias externas, acompañado de `db/postgres-schema.sql` listo para migrar a PostgreSQL.

---

## 2. Requisitos Obligatorios para Operar con Dinero Real en Brasil
Para pasar de este MVP a operación real bajo la **Lei nº 14.790/2023** y las ordenanzas de la **SPA/MF (Secretaria de Prêmios e Apostas do Ministério da Fazenda)**:

1. **Licencia y Dominio `.bet.br`**:
   - Persona jurídica constituida en Brasil con autorización de la SPA/MF y operación bajo dominio `.bet.br`.
2. **KYC y Prevención de Lavado (PLD/FT)**:
   - Integración con proveedores de verificación de identidad (CPF contra base de Receita Federal/Serpro + prueba de vida / biometría facial en registro, login crítico y retiros).
   - Bloqueo de menores de 18 años, PEPs/listas restrictivas y cuentas bancarias de terceros.
3. **Pagos vía PIX (PSP Regulado por el Banco Central)**:
   - Reemplazar los endpoints demo de PIX por un PSP autorizado en Brasil (ej. integración con webhook firmado HMAC, `txid` e `endToEndId` idempotentes).
   - Solo cuentas a nombre del mismo CPF titular pueden depositar y retirar (prohibido tarjetas de crédito y cripto en operación regulada).
4. **Certificación RNG / Proveedores de Juegos**:
   - Todo juego propio debe someterse a certificación de laboratorio acreditado (ej. GLI, BMM, eCOGRA) para verificar RTP y aleatoriedad, o bien conectarse mediante agregador certificado.
5. **Juego Responsable y Auditoría (SIGAP)**:
   - Límites de depósito/pérdida/tiempo, botón visible de autoexclusión, alertas de tiempo de sesión y reporte regulatorio estructurado hacia la SPA/MF.
