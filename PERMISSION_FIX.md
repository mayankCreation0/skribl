# 🚨 QUICK FIX: Permission Denied Error

## Error You're Seeing:
```
PERMISSION_DENIED: Permission 'artifactregistry.repositories.create' denied
```

## Root Cause:
The GitHub Actions service account doesn't have permission to CREATE repositories, only to use existing ones.

## ✅ SOLUTION (Choose One):

---

## Option 1: Quick Manual Setup (RECOMMENDED - 2 minutes)

Run these commands in your terminal or Google Cloud Shell:

```bash
# Set your project ID
export PROJECT_ID="your-actual-project-id"

# Run the setup script
./setup-artifact-registry.sh
```

That's it! The script will:
1. Enable Artifact Registry API
2. Create the 'skrible' repository
3. Grant your service account the right permissions

Then re-run your GitHub Actions workflow.

---

## Option 2: Using gcloud commands directly

```bash
export PROJECT_ID="your-actual-project-id"

# 1. Enable API
gcloud services enable artifactregistry.googleapis.com --project=$PROJECT_ID

# 2. Create repository
gcloud artifacts repositories create skrible \
    --repository-format=docker \
    --location=us-central1 \
    --description="Docker images for Skrible" \
    --project=$PROJECT_ID

# 3. Grant permissions to service account
SA_EMAIL="github-actions@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud artifacts repositories add-iam-policy-binding skrible \
    --location=us-central1 \
    --member="serviceAccount:$SA_EMAIL" \
    --role="roles/artifactregistry.writer" \
    --project=$PROJECT_ID
```

---

## Option 3: Grant Create Permission (Not Recommended)

If you really want the workflow to auto-create repositories:

```bash
export PROJECT_ID="your-actual-project-id"
SA_EMAIL="github-actions@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud projects add-iam-policy-binding $PROJECT_ID \
    --member="serviceAccount:$SA_EMAIL" \
    --role="roles/artifactregistry.repoAdmin"
```

⚠️ **Warning**: This gives broader permissions than needed for security.

---

## What Changed in the Workflow

The workflow has been updated to:
- ❌ No longer tries to auto-create the repository
- ✅ Just uses the existing repository (cleaner & more secure)
- ✅ Requires one-time manual setup (5 minutes)

---

## Verification

After running the setup, verify it worked:

```bash
# Check repository exists
gcloud artifacts repositories list \
    --location=us-central1 \
    --project=$PROJECT_ID

# Check permissions
gcloud artifacts repositories get-iam-policy skrible \
    --location=us-central1 \
    --project=$PROJECT_ID
```

---

## Next Steps

1. ✅ Run `./setup-artifact-registry.sh` (or manual commands above)
2. ✅ Wait for it to complete
3. ✅ Go to GitHub Actions and re-run the failed workflow
4. ✅ Watch it succeed! 🎉

---

## Why This Approach?

**Security Best Practice**: 
- Service accounts should have minimum required permissions
- Creating repositories is an admin task (done once)
- Pushing/pulling images is a deployment task (done often)
- Separating these is more secure

**Simplified Workflow**:
- No complex permission checks
- Faster workflow execution
- Clearer error messages if something's wrong

---

## Troubleshooting

### "Repository already exists"
✅ This is fine! Just skip to step 3 (grant permissions)

### "Service account not found"
You need to create it first. See `DEPLOYMENT_SETUP.md` Step 2.

### Still getting permission errors?
Check which service account is being used:
```bash
gcloud artifacts repositories get-iam-policy skrible \
    --location=us-central1 \
    --project=$PROJECT_ID
```

Make sure `github-actions@YOUR-PROJECT.iam.gserviceaccount.com` is listed with `artifactregistry.writer` role.

---

## Summary

**Problem**: Service account can't CREATE repositories
**Solution**: Create repository once manually with proper permissions
**Result**: Workflow can PUSH/PULL from existing repository

This is actually the recommended approach by Google Cloud! 🎯

