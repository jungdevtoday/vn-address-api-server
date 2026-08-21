# OneStudio Vietnam Address API Server

Central data server for Vietnamese administrative address lookups (Tỉnh/Thành phố, Quận/Huyện, Phường/Xã, old→new mapping table). Built so the **[OneStudio Vietnam Address for WooCommerce](https://github.com/onestudiovn/onestudio-vietnam-address-for-woocommerce)** plugin can pull this data from one place instead of every store hitting VietMap directly or bundling a copy that goes stale.

The data itself comes from VietMap's open dataset (https://github.com/vietmap-company/vietnam_administrative_address) — this server does **not** call VietMap's paid Maps API and does not need an API key to run. It's a one-time pull, refreshed manually/periodically (see below), re-served to as many WooCommerce sites as call it.

## Endpoints

All responses: `{ "success": true, "data": ... }`.

- `GET /health` — status check, returns when the data was last loaded.
- `GET /api/v1/provinces?structure=new|old` — list of provinces (default `new`).
- `GET /api/v1/districts/:provinceCode` — districts for an old-structure province.
- `GET /api/v1/wards/:parentCode?structure=new|old` — wards for a province (`new`) or district (`old`).
- `GET /api/v1/ward-mapping/:oldWardCode` — old→new ward candidates (empty array, one entry, or several if the ward was split during the 1/7/2025 merger).

Rate-limited per IP (`RATE_LIMIT_PER_MINUTE`, default 120/min) since it's meant to be called by many stores with no per-customer key.

## Run locally

```bash
npm install
cp .env.example .env
npm start
```

## Run with Docker

```bash
docker build -t vn-address-api-server .
docker run -d --name vn-address-api -p 127.0.0.1:3000:3000 --restart unless-stopped vn-address-api-server
```

Binding to `127.0.0.1` (not `0.0.0.0`) keeps the container reachable only from the host itself - the reverse proxy in front of it (see below) is what's actually internet-facing.

## Deploy on a VPS (no Docker)

```bash
git clone https://github.com/onestudiovn/onestudio-vietnam-address-api-server.git /opt/onestudio-vietnam-address-api-server
cd /opt/onestudio-vietnam-address-api-server
npm install --omit=dev
cp .env.example .env   # adjust PORT if needed

# Run under a process manager so it survives reboots/crashes
npm install -g pm2
pm2 start src/server.js --name vn-address-api
pm2 save
pm2 startup   # follow the printed instructions to enable on boot
```

The app only needs to listen on `127.0.0.1:3000` (not `0.0.0.0`) - it should never be directly internet-facing. Put a real web server in front for TLS termination and routing by domain. Two common cases:

### Behind CyberPanel (OpenLiteSpeed)

CyberPanel does **not** use nginx - it manages OpenLiteSpeed, and it already owns ports 80/443 (plus 7080 for the OLS admin UI and 8090 for the CyberPanel UI itself). Don't point anything at those ports directly; let OpenLiteSpeed proxy to the app instead:

1. In CyberPanel, **Websites > Create Website**, using the subdomain you want (e.g. `api.yourdomain.com`). This gives OpenLiteSpeed a vHost and, importantly, lets you issue a free SSL cert for it from **SSL > Manage SSL** (CyberPanel's own Let's Encrypt integration - no certbot needed).
2. Deploy the app with PM2 as above, bound to `127.0.0.1:3000`.
3. In the website's vHost config (**Websites > List Websites > Manage > vHost Conf**, or **Web Server > External App**), add an External App of type "Web Server" pointing at `127.0.0.1:3000`, then a Context (`/`) that proxies to it. CyberPanel's community docs have walkthroughs for this exact "External App as reverse proxy" pattern if the field labels differ by version - the mechanism is always the same: create a proxy External App, then a `/` Context using it.
4. Confirm `https://api.yourdomain.com/health` responds before pointing the plugin at it.

### Behind plain nginx (no control panel)

```nginx
server {
    listen 443 ssl;
    server_name api.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

(`certbot --nginx -d api.yourdomain.com` handles the certificate.)

Once it's live, put the base URL (e.g. `https://api.yourdomain.com`) into the plugin's **WooCommerce > VN Address** settings page, "Central Data Server URL" field. Leave it blank and the plugin keeps using its own bundled copy of the same data — the server is an optional enhancement, not a hard dependency.

## Refreshing the data

The province/ward/district files change only when Vietnam's administrative boundaries change (rare) or when VietMap corrects their dataset. To pull the latest:

```bash
npm run refresh-data       # provinces/districts/wards (Node, no dependencies beyond what's installed)
npm run refresh-mapping    # old->new ward mapping table (needs: pip install openpyxl)
```

Restart the server (or `pm2 restart vn-address-api`) after refreshing so it picks up the new files — they're read once into memory at startup for speed, not re-read per request.

## License

Server code: MIT.
Bundled data: sourced from VietMap under the VietMap Administrative Data License — see `src/data/LICENSE-vietmap-data.txt`. Any redistribution of this data must keep that attribution.
