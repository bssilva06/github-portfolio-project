# Railway Deployment Guide

A step-by-step guide for deploying the GitHub Portfolio Generator API to Railway.

## Step 1: Verify railway.json

Your `railway.json` is correctly configured:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "npm start",
    "healthcheckPath": "/health",
    "healthcheckTimeout": 30,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 3
  }
}
```

This configuration:
- Uses Nixpacks (Railway's default builder) - auto-detects Node.js
- Runs `npm start` which executes `node server.js`
- Health checks hit `/health` endpoint
- Auto-restarts on failure up to 3 times

---

## Step 2: Create Railway Account

1. Go to **https://railway.app**
2. Click **Login** → Sign up with GitHub (recommended for easier deployments)
3. Authorize Railway to access your GitHub account
4. Verify your email if prompted

---

## Step 3: Environment Variables

In Railway Dashboard → Your Project → **Variables** tab, add:

| Variable | Value | Required |
|----------|-------|----------|
| `NODE_ENV` | `production` | Yes |
| `ALLOWED_ORIGINS` | `https://yourdomain.com,https://www.yourdomain.com` | Yes (for CORS) |
| `GITHUB_TOKEN` | Your GitHub Personal Access Token | Recommended |
| `RATE_LIMIT_WINDOW_MS` | `900000` (15 min default) | Optional |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Optional |

### Notes

- **PORT** is automatically set by Railway - don't add it manually
- Get a GitHub token at: https://github.com/settings/tokens (needs `public_repo` scope)
- Without `GITHUB_TOKEN`, you're limited to 60 GitHub API requests/hour
- `ALLOWED_ORIGINS` should be a comma-separated list of domains allowed to access your API

---

## Step 4: Deploy Commands

Open your terminal in the project directory and run:

```bash
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login to Railway (opens browser)
railway login

# 3. Initialize project (creates new Railway project)
railway init

# 4. Link to your project (if not auto-linked)
railway link

# 5. Deploy your app
railway up
```

### Alternative: Deploy via GitHub

1. Push code to GitHub
2. In Railway Dashboard → **New Project** → **Deploy from GitHub repo**
3. Select your repository
4. Railway auto-deploys on every push to main

---

## Step 5: Get Your Production API URL

### Option A - CLI

```bash
railway domain
```

### Option B - Dashboard

1. Go to Railway Dashboard → Your Project
2. Click on your service
3. Go to **Settings** → **Networking** → **Generate Domain**
4. Your URL will be: `https://your-project-name.up.railway.app`

---

## Step 6: Check Logs

### CLI

```bash
# View live logs
railway logs

# View recent logs
railway logs --tail 100
```

### Dashboard

1. Railway Dashboard → Your Project → Your Service
2. Click **Deployments** tab to see build logs
3. Click **Logs** tab for runtime logs

---

## Troubleshooting

### Build Fails
- Check `package.json` has correct `engines.node` version
- Ensure all dependencies are listed in `dependencies` (not just `devDependencies`)

### Health Check Fails
- Ensure `/health` endpoint responds within 30 seconds
- Check logs for startup errors

### CORS Errors
- Add your frontend domain to `ALLOWED_ORIGINS` environment variable
- Multiple origins should be comma-separated

### GitHub API Rate Limiting
- Add a `GITHUB_TOKEN` to increase limit from 60 to 5,000 requests/hour

---

## Quick Test After Deployment

```bash
# Replace with your Railway URL
curl https://your-app.up.railway.app/health
```

Expected response:
```json
{"status":"ok","timestamp":"...","uptime":...}
```

## API Endpoints

Once deployed, your endpoints will be:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API info |
| GET | `/health` | Health check |
| POST | `/api/analyze-github` | Analyze a GitHub profile |
| POST | `/api/generate-site` | Generate portfolio website |
| GET | `/api/download/:filename` | Download generated portfolio |
