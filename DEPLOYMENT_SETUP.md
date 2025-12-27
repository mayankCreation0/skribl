# Deployment Setup Guide

## Google Cloud Platform Setup

This guide will help you set up the deployment pipeline for Skrible on Google Cloud Platform (GCP).

## Prerequisites

1. Google Cloud Platform account
2. A GCP project created
3. GitHub repository with GitHub Actions enabled

## Step 1: Enable Required GCP APIs

Run these commands in Google Cloud Shell or locally with gcloud CLI:

```bash
# Set your project ID
export PROJECT_ID="your-project-id"
gcloud config set project $PROJECT_ID

# Enable required APIs
gcloud services enable artifactregistry.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable cloudbuild.googleapis.com
gcloud services enable iam.googleapis.com
```

## Step 2: Create a Service Account

```bash
# Create service account
gcloud iam service-accounts create github-actions-deployer \
  --display-name="GitHub Actions Deployer" \
  --description="Service account for GitHub Actions to deploy to Cloud Run"

# Grant necessary permissions
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.admin"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/iam.serviceAccountUser"

# Create and download key
gcloud iam service-accounts keys create github-actions-key.json \
  --iam-account=github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com
```

## Step 3: Create Artifact Registry Repository (Optional)

The workflow will auto-create the repository, but you can create it manually:

```bash
gcloud artifacts repositories create skrible \
  --repository-format=docker \
  --location=us-central1 \
  --description="Docker images for Skrible application"
```

## Step 4: Set up Redis (Required for Production)

### Option A: Google Cloud Memorystore (Recommended)

```bash
gcloud redis instances create skrible-redis \
  --size=1 \
  --region=us-central1 \
  --redis-version=redis_6_x \
  --tier=basic
  
# Get the Redis host
gcloud redis instances describe skrible-redis \
  --region=us-central1 \
  --format="get(host)"
```

### Option B: External Redis Provider

Use services like:
- [Redis Cloud](https://redis.com/try-free/)
- [Upstash](https://upstash.com/)
- [AWS ElastiCache](https://aws.amazon.com/elasticache/)

## Step 5: Configure GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions

Add the following secrets:

### Required Secrets:

1. **GCP_PROJECT_ID**
   - Your GCP project ID
   - Example: `my-project-123456`

2. **GCP_SA_KEY**
   - Contents of `github-actions-key.json` file
   - Copy the entire JSON file content

3. **REDIS_URL**
   - Your Redis connection URL
   - Format: `redis://[password@]host:port`
   - Example: `redis://:mypassword@10.0.0.1:6379`

4. **CLIENT_URL**
   - Your frontend URL
   - Example: `https://skrible.vercel.app`

5. **ALLOWED_ORIGINS**
   - Comma-separated list of allowed CORS origins
   - Example: `https://skrible.vercel.app,http://localhost:5173`

## Step 6: Verify GitHub Actions Workflow

The workflow at `.github/workflows/server-deploy.yml` is configured to:

1. ✅ Run on push to `main` branch (when server files change)
2. ✅ Run tests before deployment
3. ✅ Build Docker image
4. ✅ Push to Google Artifact Registry
5. ✅ Deploy to Cloud Run
6. ✅ Run health checks
7. ✅ Auto-create Artifact Registry repository if needed

## Step 7: Trigger Deployment

### Automatic Deployment:
```bash
# Make a change to any file in server/
git add server/
git commit -m "trigger deployment"
git push origin main
```

### Manual Deployment:
Go to GitHub → Actions → "Deploy Server to Cloud Run" → "Run workflow"

## Monitoring Deployment

1. **GitHub Actions**: 
   - Go to your repository → Actions tab
   - Watch the workflow progress

2. **Cloud Run Console**:
   - Visit: https://console.cloud.google.com/run
   - View logs and metrics

3. **Health Check**:
   - After deployment, check: `https://YOUR-SERVICE-URL/health`

## Architecture

```
GitHub → GitHub Actions → Build → Artifact Registry → Cloud Run
                                                          ↓
                                                      Redis (Memorystore)
```

## Image URLs

- **Registry**: `us-central1-docker.pkg.dev`
- **Project**: `${PROJECT_ID}`
- **Repository**: `skrible`
- **Image**: `skrible-server`
- **Full URL**: `us-central1-docker.pkg.dev/${PROJECT_ID}/skrible/skrible-server:latest`

## Troubleshooting

### Issue: "denied: Permission denied"
**Solution**: Verify service account has `artifactregistry.admin` role

### Issue: "Repository not found"
**Solution**: The workflow will create it automatically, or create manually using Step 3

### Issue: "Redis connection failed"
**Solution**: 
- Verify Redis URL is correct
- Check Redis is accessible from Cloud Run
- For Memorystore: Ensure VPC connector is configured

### Issue: "Health check failed"
**Solution**:
- Check Cloud Run logs: `gcloud run services logs read skrible-server --region=us-central1`
- Verify all environment variables are set
- Ensure PORT is set to 8000

## Clean Up

To delete resources:

```bash
# Delete Cloud Run service
gcloud run services delete skrible-server --region=us-central1

# Delete Artifact Registry repository
gcloud artifacts repositories delete skrible --location=us-central1

# Delete Redis instance
gcloud redis instances delete skrible-redis --region=us-central1

# Delete service account
gcloud iam service-accounts delete github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com
```

## Cost Estimation

- **Cloud Run**: Free tier includes 2M requests/month
- **Artifact Registry**: $0.10/GB/month storage
- **Redis (Memorystore Basic 1GB)**: ~$35/month
- **Bandwidth**: $0.12/GB egress

## Additional Resources

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Artifact Registry Documentation](https://cloud.google.com/artifact-registry/docs)
- [GitHub Actions for GCP](https://github.com/google-github-actions)

