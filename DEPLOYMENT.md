# Deploying to Railway

This guide walks you through deploying the GitHub Portfolio Generator API to Railway.

## Prerequisites

- A [Railway](https://railway.app) account (free tier available)
- A GitHub account (for connecting your repo)
- [Railway CLI](https://docs.railway.app/develop/cli) (optional, for CLI deployment)

## Method 1: Deploy via GitHub (Recommended)

### Step 1: Push to GitHub

```bash
# Initialize git repo if not already done
git init
git add .
git commit -m "Initial commit: GitHub Portfolio Generator API"

# Create repo on GitHub and push
gh repo create github-portfolio-generator --public --source=. --push
```

### Step 2: Deploy on Railway

1. Go to [railway.app](https://railway.app) and sign in
2. Click **"New Project"**
3. Select **"Deploy from GitHub repo"**
4. Choose your `github-portfolio-generator` repository
5. Railway will auto-detect Node.js and deploy

### Step 3: Configure Environment Variables

In your Railway project dashboard:

1. Click on your service
2. Go to **"Variables"** tab
3. Add the following variables:

| Variable | Value | Required |
|----------|-------|----------|
| `NODE_ENV` | `production` | Yes |
| `GITHUB_TOKEN` | Your GitHub PAT | No (but recommended) |
| `ALLOWED_ORIGINS` | Your frontend URL | No |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | No |

### Step 4: Get Your API URL

1. Go to **"Settings"** tab
2. Under **"Networking"**, click **"Generate Domain"**
3. Your API will be available at `https://your-app.up.railway.app`

## Method 2: Deploy via Railway CLI

### Step 1: Install Railway CLI

```bash
# macOS
brew install railway

# Windows (PowerShell)
iwr https://raw.githubusercontent.com/railwayapp/cli/master/install.ps1 -useb | iex

# npm (any platform)
npm install -g @railway/cli
```

### Step 2: Login and Deploy

```bash
# Login to Railway
railway login

# Initialize new project
railway init

# Deploy
railway up

# Set environment variables
railway variables set NODE_ENV=production
railway variables set GITHUB_TOKEN=your_token_here

# Generate a public domain
railway domain
```

## Environment Variables Reference

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port (Railway sets this automatically) | `3000` |
| `NODE_ENV` | Environment mode | `development` |
| `GITHUB_TOKEN` | GitHub Personal Access Token for higher rate limits | - |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed CORS origins | `*` (dev) |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in milliseconds | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | `100` |
| `OUTPUT_DIR` | Directory for generated files | `./generated` |

## Creating a GitHub Token (Optional but Recommended)

Without a token, GitHub API limits you to 60 requests/hour. With a token, you get 5,000/hour.

1. Go to [github.com/settings/tokens](https://github.com/settings/tokens)
2. Click **"Generate new token (classic)"**
3. Give it a name like "Portfolio Generator"
4. **No scopes needed** (public data only)
5. Click **"Generate token"**
6. Copy the token and add it to Railway as `GITHUB_TOKEN`

## Testing Your Deployment

```bash
# Replace with your Railway URL
API_URL="https://your-app.up.railway.app"

# Health check
curl $API_URL/health

# Test analyze endpoint
curl -X POST $API_URL/api/analyze-github \
  -H "Content-Type: application/json" \
  -d '{"username": "octocat"}'

# Test generate endpoint
curl -X POST $API_URL/api/generate-site \
  -H "Content-Type: application/json" \
  -d '{"username": "octocat", "selectedRepos": [{"name": "Hello-World"}], "templateId": "basic-template"}'
```

## Important Notes

### Ephemeral Storage

Railway uses ephemeral storage, meaning generated zip files are temporary and will be lost on redeploy. For production use, consider:

- Adding cloud storage (AWS S3, Cloudflare R2) for persistent file storage
- Using signed URLs with expiration for downloads
- Implementing a cleanup job for old files

### Rate Limiting

The API includes built-in rate limiting:
- General API: 100 requests per 15 minutes
- GitHub analysis: 50 requests per hour
- Site generation: 10 requests per hour

### Monitoring

Railway provides built-in:
- Logs: View in the **"Deployments"** tab
- Metrics: CPU, Memory, Network usage
- Health checks: Configured via `/health` endpoint

## Troubleshooting

### Build Fails
- Check that all dependencies are in `package.json`
- Ensure Node.js version compatibility (18+ recommended)

### 503 Service Unavailable
- Check logs for startup errors
- Verify environment variables are set correctly

### GitHub API Rate Limit Errors
- Add a `GITHUB_TOKEN` to increase limits
- Check current rate limit status in response headers

## Cost

Railway's free tier includes:
- $5 of usage credits per month
- Enough for small-to-medium traffic APIs
- No credit card required to start

For higher traffic, Railway's paid plans start at $5/month.
