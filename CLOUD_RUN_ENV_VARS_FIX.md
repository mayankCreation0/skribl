# Cloud Run Environment Variables Fix

## Problem
The `gcloud run deploy` command was failing with:
```
ERROR: (gcloud.run.deploy) argument --set-env-vars: Bad syntax for dict arg: [http://localhost:3000]
```

This error occurred because URLs and other values with special characters (`:`, `/`, `,`, etc.) were not properly escaped when passed via `--set-env-vars`.

## Root Cause
When using `--set-env-vars` with inline values like:
```bash
--set-env-vars "NODE_ENV=production,CLIENT_URL=https://example.com,ALLOWED_ORIGINS=http://localhost:3000"
```

The gcloud CLI parser gets confused by special characters in the values, especially:
- Colons (`:`) in URLs
- Forward slashes (`/`) in URLs  
- Commas (`,`) if URLs contain them
- Equal signs (`=`) in complex values

## Solution Applied ✅

**Using `--env-vars-file` (Best Practice)**

Changed from inline `--set-env-vars` to a YAML file approach:

```yaml
- name: Create env vars file
  run: |
    cat > env-vars.yaml <<EOF
    NODE_ENV: production
    REDIS_URL: "${{ secrets.REDIS_URL }}"
    CLIENT_URL: "${{ secrets.CLIENT_URL }}"
    ALLOWED_ORIGINS: "${{ secrets.ALLOWED_ORIGINS }}"
    LOG_LEVEL: info
    MAX_PLAYERS_PER_ROOM: "8"
    ROOM_TTL_SECONDS: "3600"
    EOF

- name: Deploy to Cloud Run
  run: |
    gcloud run deploy ${{ env.SERVICE_NAME }} \
      --image ... \
      --region ${{ env.REGION }} \
      --platform managed \
      --allow-unauthenticated \
      --port 8000 \
      --memory 512Mi \
      --cpu 1 \
      --min-instances 0 \
      --max-instances 10 \
      --timeout 300 \
      --env-vars-file env-vars.yaml
```

## Why This Works

1. **YAML Format**: The env-vars.yaml file uses proper YAML syntax where values are quoted
2. **No Escaping Issues**: gcloud reads the file and properly parses each value
3. **Better Maintainability**: Easier to read and modify environment variables
4. **Handles Complex Values**: Can handle URLs, JSON, and other complex strings without escaping issues

## Alternative Solutions

### Option 1: Using `--update-env-vars` (Not Recommended)
```bash
--update-env-vars "NODE_ENV=production" \
--update-env-vars "REDIS_URL=${{ secrets.REDIS_URL }}" \
--update-env-vars "CLIENT_URL=${{ secrets.CLIENT_URL }}"
```
⚠️ This is verbose and doesn't work well with many variables.

### Option 2: Manual Escaping (Error Prone)
```bash
--set-env-vars "NODE_ENV=production,REDIS_URL=redis://...,CLIENT_URL=https://..."
```
⚠️ Requires careful escaping of each special character - very error-prone.

### Option 3: Using gcloud run services update (Alternative)
```bash
gcloud run services update $SERVICE_NAME \
  --update-env-vars KEY1=VALUE1,KEY2=VALUE2 \
  --region $REGION
```
⚠️ Requires service to exist first, not ideal for initial deployments.

## YAML File Format

The env-vars.yaml file should follow this structure:

```yaml
KEY_NAME: "value"
ANOTHER_KEY: "another value"
URL_KEY: "https://example.com:8080/path"
NUMBER_KEY: "123"
```

**Important Notes:**
- Always quote values that contain special characters
- Numbers should also be quoted if you want them as strings
- No need for `export` or other shell syntax
- One key-value pair per line

## Testing Locally

To test if your env vars file is valid:

```bash
cd server
cat > env-vars.yaml <<EOF
NODE_ENV: production
REDIS_URL: "redis://localhost:6379"
CLIENT_URL: "http://localhost:3000"
ALLOWED_ORIGINS: "http://localhost:3000,https://app.example.com"
LOG_LEVEL: info
MAX_PLAYERS_PER_ROOM: "8"
ROOM_TTL_SECONDS: "3600"
EOF

# Validate with gcloud (dry run)
gcloud run deploy skrible-server \
  --image gcr.io/test/test \
  --env-vars-file env-vars.yaml \
  --region us-central1 \
  --dry-run
```

## Deployment Status

After this fix is merged and pushed to main:
1. GitHub Actions will trigger automatically
2. The deployment will use the env-vars.yaml approach
3. No more "Bad syntax for dict arg" errors
4. All environment variables will be properly set

## Verification

After deployment, verify environment variables are set:

```bash
gcloud run services describe skrible-server \
  --region us-central1 \
  --format="value(spec.template.spec.containers[0].env)"
```

Or check in the Cloud Console:
1. Go to Cloud Run → skrible-server
2. Click on "Variables & Secrets" tab
3. Verify all environment variables are present

## References

- [gcloud run deploy documentation](https://cloud.google.com/sdk/gcloud/reference/run/deploy)
- [Cloud Run environment variables](https://cloud.google.com/run/docs/configuring/environment-variables)
- [gcloud topic flags-file](https://cloud.google.com/sdk/gcloud/reference/topic/flags-file)

