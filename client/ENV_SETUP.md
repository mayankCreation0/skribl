# Skrible Client - Environment Variables Configuration

## Overview
This document explains how to properly configure environment variables for the Skrible client application.

## Vite Environment Variables

Vite requires environment variables to be:
1. **Prefixed with `VITE_`** to be exposed to the client
2. **Set at build time** (not runtime)
3. **Configured in Vercel project settings** for production

## Required Variables

### Development
Create a `.env` file in the `client/` directory:

```bash
VITE_SERVER_URL=http://localhost:8000
```

### Production (Vercel)

**DO NOT** use `vercel.json` for `VITE_` variables. Instead:

#### Method 1: Vercel Dashboard (Recommended)
1. Go to your project on [Vercel Dashboard](https://vercel.com/dashboard)
2. Navigate to **Settings** → **Environment Variables**
3. Add the following variable:
   - **Name**: `VITE_SERVER_URL`
   - **Value**: `https://skrible-server-621851199274.us-central1.run.app`
   - **Environment**: Production (and Preview if needed)
4. Click **Save**
5. Redeploy your application

#### Method 2: Vercel CLI
```bash
vercel env add VITE_SERVER_URL production
# Then paste: https://skrible-server-621851199274.us-central1.run.app
```

#### Method 3: `.env.production` (Not recommended for secrets)
Create `.env.production` in `client/` directory:
```bash
VITE_SERVER_URL=https://skrible-server-621851199274.us-central1.run.app
```

**Note**: This file should NOT be committed to git if it contains sensitive data.

## How It Works

### Build Time
When Vite builds the application:
```typescript
// src/config/env.ts
export const ENV = {
  SERVER_URL: import.meta.env.VITE_SERVER_URL || 'http://localhost:8000',
}
```

Vite replaces `import.meta.env.VITE_SERVER_URL` with the actual value during build.

### Socket Connection
```typescript
// src/services/socket.ts
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:8000'
```

This value is baked into the JavaScript bundle at build time.

## Verification

### Check Current Value (Development)
```bash
npm run dev
# Check browser console for connection logs
```

### Check Current Value (Production Build)
```bash
npm run build
# Search in dist/assets/*.js for the server URL
grep -r "skrible-server" dist/assets/
```

## Common Issues

### Issue 1: Environment Variable Not Working
**Symptom**: Still connecting to `localhost:8000` in production

**Solution**: 
- Ensure variable is prefixed with `VITE_`
- Set in Vercel project settings, not in code
- Trigger a new deployment after adding the variable

### Issue 2: `vercel.json` env Not Working
**Symptom**: Variables in `vercel.json` `env` field are ignored

**Reason**: Vite build-time variables must be set in Vercel project settings or `.env.*` files

**Solution**: Use Vercel Dashboard to set environment variables

### Issue 3: WebSocket Connection Failing
**Symptom**: "Connection error" in console

**Possible Causes**:
1. `VITE_SERVER_URL` not set correctly
2. Backend CORS not configured for your domain
3. Backend server not running

**Debugging**:
```bash
# Check what URL is being used
npm run build
grep -r "socket" dist/assets/*.js | grep "https"
```

## Security Notes

- ✅ `VITE_SERVER_URL` is **safe to expose** (it's a public API endpoint)
- ❌ **Never** prefix sensitive secrets with `VITE_` (they'll be in the bundle)
- ✅ API keys and secrets should only be on the backend

## Example Configurations

### Local Development
```bash
# .env
VITE_SERVER_URL=http://localhost:8000
```

### Staging
```bash
# Vercel Environment Variables → Preview
VITE_SERVER_URL=https://skrible-server-staging.run.app
```

### Production
```bash
# Vercel Environment Variables → Production
VITE_SERVER_URL=https://skrible-server-621851199274.us-central1.run.app
```

## Testing

After setting environment variables:

1. **Trigger a new deployment**:
   ```bash
   git commit --allow-empty -m "trigger rebuild"
   git push
   ```

2. **Check the build logs** on Vercel for:
   ```
   VITE_SERVER_URL=https://skrible-server-621851199274.us-central1.run.app
   ```

3. **Verify in browser**:
   - Open https://skribl.vercel.app
   - Check Network tab for WebSocket connection to correct URL
   - Check Console for connection logs

## References

- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode.html)
- [Vercel Environment Variables](https://vercel.com/docs/concepts/projects/environment-variables)

