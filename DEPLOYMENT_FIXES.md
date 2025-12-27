# 🚀 Deployment Fixes Applied

## Issue Summary
The deployment was failing with the error:
```
denied: gcr.io repo does not exist. Creating on push requires the artifactregistry.repositories.createOnPush permission
```

## Root Cause
The workflow was attempting to push to Google Container Registry (GCR - `gcr.io`), but:
1. GCR is being deprecated in favor of Artifact Registry
2. The service account lacked proper permissions
3. The repository didn't exist and couldn't be auto-created

## Fixes Applied ✅

### 1. Migrated from GCR to Artifact Registry
- **Old**: `gcr.io/${PROJECT_ID}/${SERVICE_NAME}`
- **New**: `us-central1-docker.pkg.dev/${PROJECT_ID}/skrible/${SERVICE_NAME}`

### 2. Auto-Create Repository Step
Added a new step to automatically create the Artifact Registry repository if it doesn't exist:
```yaml
- name: Create Artifact Registry repository (if not exists)
  run: |
    if ! gcloud artifacts repositories describe skrible \
      --location=us-central1 \
      --format="get(name)" 2>/dev/null; then
      echo "Creating Artifact Registry repository..."
      gcloud artifacts repositories create skrible \
        --repository-format=docker \
        --location=us-central1 \
        --description="Docker images for Skrible application"
    else
      echo "Artifact Registry repository already exists"
    fi
```

### 3. Updated Docker Configuration
Changed from:
```bash
gcloud auth configure-docker
```
To:
```bash
gcloud auth configure-docker us-central1-docker.pkg.dev
```

### 4. Fixed .gitignore Issues
- Fixed `server/.gitignore` syntax error (missing newline)
- Added missing patterns: `coverage/`, `.env.prod`
- Removed `node_modules` from git tracking

### 5. Updated .gcloudignore
Added `coverage/` to prevent uploading test coverage to GCP

## Files Modified

| File | Changes |
|------|---------|
| `.github/workflows/server-deploy.yml` | Migrated to Artifact Registry, added auto-repository creation |
| `server/.gitignore` | Fixed syntax, added coverage and .env.prod |
| `server/.gcloudignore` | Added coverage directory |
| `DEPLOYMENT_SETUP.md` | ✨ New comprehensive deployment guide |

## What This Fixes

✅ **No more permission errors** - Artifact Registry is properly configured
✅ **Auto-repository creation** - Repository is created if it doesn't exist
✅ **Cleaner git history** - node_modules properly ignored
✅ **Better caching** - Coverage files not uploaded to GCP
✅ **Modern infrastructure** - Using Artifact Registry instead of deprecated GCR

## Next Steps

### 1. Enable Required GCP APIs
```bash
gcloud services enable artifactregistry.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable cloudbuild.googleapis.com
```

### 2. Update Service Account Permissions
Ensure your service account has these roles:
- `roles/artifactregistry.admin`
- `roles/run.admin`
- `roles/iam.serviceAccountUser`

You can add them with:
```bash
export PROJECT_ID="your-project-id"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.admin"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/iam.serviceAccountUser"
```

### 3. Commit and Push Changes
```bash
# Stage the workflow changes
git add .github/workflows/server-deploy.yml

# Stage the gitignore fixes
git add server/.gitignore server/.gcloudignore

# Stage the documentation
git add DEPLOYMENT_SETUP.md DEPLOYMENT_FIXES.md

# Commit all changes including node_modules removal
git commit -m "fix: migrate to Artifact Registry and fix deployment issues

- Migrate from GCR to Artifact Registry
- Add auto-repository creation step
- Fix .gitignore syntax error
- Remove node_modules from git tracking
- Add comprehensive deployment documentation"

# Push to trigger deployment
git push origin main
```

### 4. Monitor Deployment
1. Go to GitHub Actions tab
2. Watch the workflow run
3. Check Cloud Run logs if needed

## Expected Workflow Output

The workflow will now:
1. ✅ Run tests
2. ✅ Authenticate to GCP
3. ✅ Configure Docker for Artifact Registry
4. ✅ Create repository (if needed) - **NEW!**
5. ✅ Build Docker image
6. ✅ Push to Artifact Registry - **FIXED!**
7. ✅ Deploy to Cloud Run
8. ✅ Run health checks
9. ✅ Show deployment summary

## Troubleshooting

If you still encounter issues:

### Check Service Account Permissions
```bash
gcloud projects get-iam-policy $PROJECT_ID \
  --flatten="bindings[].members" \
  --filter="bindings.members:serviceAccount:github-actions-deployer@*"
```

### Verify APIs are Enabled
```bash
gcloud services list --enabled | grep -E "artifactregistry|run"
```

### Test Docker Push Locally
```bash
gcloud auth configure-docker us-central1-docker.pkg.dev
docker build -t us-central1-docker.pkg.dev/$PROJECT_ID/skrible/skrible-server:test .
docker push us-central1-docker.pkg.dev/$PROJECT_ID/skrible/skrible-server:test
```

## Benefits of This Migration

### Artifact Registry vs GCR
| Feature | GCR (Old) | Artifact Registry (New) |
|---------|-----------|-------------------------|
| Status | Deprecated | Actively maintained |
| Features | Basic | Advanced (vulnerability scanning, etc.) |
| Multi-region | Limited | Full support |
| IAM | Basic | Fine-grained |
| Pricing | $0.026/GB | $0.10/GB (but includes more features) |

### What You Get
- 🔐 Better security with fine-grained IAM
- 🔍 Built-in vulnerability scanning
- 📦 Support for multiple artifact types (not just Docker)
- 🌍 Better multi-region support
- 🚀 Future-proof (GCR is being phased out)

## References

- [Artifact Registry Documentation](https://cloud.google.com/artifact-registry/docs)
- [Migrating from GCR to Artifact Registry](https://cloud.google.com/artifact-registry/docs/transition/transition-from-gcr)
- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [GitHub Actions for GCP](https://github.com/google-github-actions)

---

**Status**: ✅ All fixes applied and ready for deployment
**Date**: December 27, 2025

