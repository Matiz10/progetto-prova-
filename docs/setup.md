# Setup

## Avvio rapido

Il backend usa solo moduli nativi di Node.js.

```powershell
cd C:\dev\LogOS\backend
npm start
```

Apri poi:

```text
http://localhost:3001
```

## Configurazione

Variabili disponibili:

- `PORT`: porta HTTP, default `3001`.
- `VAULT_PATH`: percorso del vault Obsidian. Se non impostato usa `vault-template`.

## Endpoint principali

- `GET /api/health`
- `GET /api/spedizioni`
- `POST /api/spedizioni`
- `GET /api/clienti`
- `GET /api/autisti`
- `GET /api/mezzi`
- `POST /api/ai/report`
