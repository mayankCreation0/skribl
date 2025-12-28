# 🔧 Fixing CORS Issue: GitHub Secrets Setup

## 🚨 The Problem

Your Cloud Run logs show:
```
Socket.IO CORS blocked
origin: "https://skribl.vercel.app"
```

**Root Cause**: The `ALLOWED_ORIGINS` GitHub Secret is not set, so your deployment is blocking all CORS requests.

---

## ✅ Solution: Add GitHub Secrets

### Step 1: Go to GitHub Repository Settings

1. Navigate to: https://github.com/YOUR_USERNAME/skrible
2. Click **"Settings"** tab (top right)
3. In left sidebar: **"Secrets and variables"** → **"Actions"**

### Step 2: Add Required Secrets

Click **"New repository secret"** for each of these:

#### 1. ALLOWED_ORIGINS (REQUIRED - This fixes your CORS issue!)
```
Name: ALLOWED_ORIGINS
Value: https://skribl.vercel.app,https://skrible.vercel.app
```
⚠️ **No spaces, comma-separated, no trailing slashes**

#### 2. REDIS_URL (Optional - has fallback)
```
Name: REDIS_URL
Value: redis://your-redis-instance:6379
```
(Or leave empty to use default: `redis://localhost:6379`)

#### 3. CLIENT_URL (Optional - has fallback)
```
Name: CLIENT_URL
Value: https://skribl.vercel.app
```

### Step 3: Trigger Redeployment

#### Option A: Push to main branch
```bash
cd /Users/mayankraj/Documents/skrible
git checkout main
git merge development
git push origin main
```

#### Option B: Manual workflow trigger
1. Go to: https://github.com/YOUR_USERNAME/skrible/actions
2. Click **"Deploy Server to Cloud Run"** workflow
3. Click **"Run workflow"** → Select `main` branch → **"Run workflow"**

### Step 4: Verify Deployment

1. **Check GitHub Actions**:
   - Go to: https://github.com/YOUR_USERNAME/skrible/actions
   - Wait for the workflow to complete (5-10 minutes)
   - Should show green checkmark ✅

2. **Check Cloud Run Logs**:
   - Go to: https://console.cloud.google.com/run/detail/us-central1/skrible-server/logs
   - Look for: `"CORS allowed origins"`
   - Should show: `["https://skribl.vercel.app", "https://skrible.vercel.app"]`

3. **Test Your Frontend**:
   - Open: https://skribl.vercel.app
   - Open browser console (F12)
   - Should see: `✅ Socket connected`
   - Should NOT see: `WebSocket connection failed`

---

## 📊 What Changed

### Before (Broken):
```yaml
ALLOWED_ORIGINS: "${{ secrets.ALLOWED_ORIGINS }}"
# If secret doesn't exist → ALLOWED_ORIGINS: ""
# Empty string → CORS blocks everything
```

### After (Fixed):
```yaml
ALLOWED_ORIGINS: "${{ secrets.ALLOWED_ORIGINS || 'https://skribl.vercel.app,https://skrible.vercel.app' }}"
# If secret doesn't exist → Uses fallback production URLs
# Has value → CORS works!
```

---

## 🎯 Quick Reference

### GitHub Secrets You Need:

| Secret Name | Required? | Value | Purpose |
|-------------|-----------|-------|---------|
| `GCP_PROJECT_ID` | ✅ | `skribl-482506` | Already set |
| `GCP_SA_KEY` | ✅ | `{...json...}` | Already set |
| `ALLOWED_ORIGINS` | 🔴 **MISSING** | `https://skribl.vercel.app,https://skrible.vercel.app` | **Fix CORS** |
| `REDIS_URL` | ⚠️ Optional | `redis://...` | Redis connection |
| `CLIENT_URL` | ⚠️ Optional | `https://skribl.vercel.app` | Primary client |

### After Adding Secrets:

1. ✅ Push code to `main` branch OR trigger workflow manually
2. ✅ Wait for deployment to complete
3. ✅ Test at https://skribl.vercel.app
4. ✅ WebSocket should connect successfully!

---

## 🐛 Troubleshooting

### If CORS is still blocked after adding secrets:

1. **Verify secret was added**:
   - Go to GitHub repo → Settings → Secrets → Actions
   - You should see `ALLOWED_ORIGINS` listed

2. **Check workflow run**:
   - Go to Actions tab
   - Click latest run
   - Expand "Create env vars file" step
   - Should show: `ALLOWED_ORIGINS: "https://skribl.vercel.app,..."`

3. **Check Cloud Run logs**:
   - Should see: `"CORS allowed origins": ["https://skribl.vercel.app", ...]`
   - Should NOT see: `"Socket.IO CORS blocked"`

4. **Force clean deploy**:
   ```bash
   # Delete existing service and redeploy
   gcloud run services delete skrible-server --region us-central1
   # Then trigger workflow again
   ```

---

## 📖 References

- [GitHub Encrypted Secrets Documentation](https://docs.github.com/en/actions/security-guides/encrypted-secrets)
- [Cloud Run Environment Variables](https://cloud.google.com/run/docs/configuring/environment-variables)
- Your Cloud Run Logs: https://console.cloud.google.com/run/detail/us-central1/skrible-server/logs

---

## ⚡ Quick Fix (If You Can't Wait)

If you need an immediate fix without waiting for GitHub Actions:

```bash
# Set environment variable directly in Cloud Run
gcloud run services update skrible-server \
  --region us-central1 \
  --update-env-vars "ALLOWED_ORIGINS=https://skribl.vercel.app,https://skrible.vercel.app"
```

This will take effect immediately (30 seconds), but will be overwritten on next GitHub deployment.

