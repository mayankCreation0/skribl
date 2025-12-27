#!/bin/bash

# GCP Deployment Verification Script
# This script helps verify your GCP setup is correct

set -e

echo "🔍 GCP Deployment Setup Verification"
echo "===================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if PROJECT_ID is set
if [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}❌ PROJECT_ID not set${NC}"
    echo "Please set it: export PROJECT_ID=your-project-id"
    exit 1
fi

echo -e "${GREEN}✓${NC} Using PROJECT_ID: $PROJECT_ID"
echo ""

# Function to check if API is enabled
check_api() {
    local api=$1
    local name=$2
    if gcloud services list --enabled --project=$PROJECT_ID | grep -q "$api"; then
        echo -e "${GREEN}✓${NC} $name API enabled"
        return 0
    else
        echo -e "${RED}✗${NC} $name API NOT enabled"
        echo "  Enable with: gcloud services enable $api --project=$PROJECT_ID"
        return 1
    fi
}

# Function to check service account
check_service_account() {
    local sa_email="github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com"
    
    if gcloud iam service-accounts describe $sa_email --project=$PROJECT_ID &>/dev/null; then
        echo -e "${GREEN}✓${NC} Service account exists: $sa_email"
        return 0
    else
        echo -e "${RED}✗${NC} Service account NOT found: $sa_email"
        echo "  Create with commands in DEPLOYMENT_SETUP.md"
        return 1
    fi
}

# Function to check IAM role
check_role() {
    local role=$1
    local sa_email="github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com"
    
    if gcloud projects get-iam-policy $PROJECT_ID \
        --flatten="bindings[].members" \
        --filter="bindings.members:serviceAccount:$sa_email AND bindings.role:$role" \
        --format="value(bindings.role)" | grep -q "$role"; then
        echo -e "${GREEN}✓${NC} Role assigned: $role"
        return 0
    else
        echo -e "${RED}✗${NC} Role NOT assigned: $role"
        return 1
    fi
}

# Function to check Artifact Registry repository
check_artifact_registry_repo() {
    if gcloud artifacts repositories describe skrible \
        --location=us-central1 \
        --project=$PROJECT_ID &>/dev/null; then
        echo -e "${GREEN}✓${NC} Artifact Registry repository 'skrible' exists"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Artifact Registry repository 'skrible' NOT found"
        echo "  (This is OK - the workflow will create it automatically)"
        return 0
    fi
}

echo "📋 Checking Required APIs..."
echo "----------------------------"
all_apis_ok=true
check_api "artifactregistry.googleapis.com" "Artifact Registry" || all_apis_ok=false
check_api "run.googleapis.com" "Cloud Run" || all_apis_ok=false
check_api "cloudbuild.googleapis.com" "Cloud Build" || all_apis_ok=false
check_api "iam.googleapis.com" "IAM" || all_apis_ok=false
echo ""

echo "👤 Checking Service Account..."
echo "-------------------------------"
sa_exists=true
check_service_account || sa_exists=false
echo ""

if [ "$sa_exists" = true ]; then
    echo "🔐 Checking IAM Roles..."
    echo "------------------------"
    all_roles_ok=true
    check_role "roles/artifactregistry.admin" || all_roles_ok=false
    check_role "roles/run.admin" || all_roles_ok=false
    check_role "roles/iam.serviceAccountUser" || all_roles_ok=false
    echo ""
fi

echo "📦 Checking Artifact Registry..."
echo "--------------------------------"
check_artifact_registry_repo
echo ""

echo "🔍 Summary"
echo "=========="
echo ""

if [ "$all_apis_ok" = true ] && [ "$sa_exists" = true ] && [ "$all_roles_ok" = true ]; then
    echo -e "${GREEN}✅ All checks passed! Your GCP setup is ready.${NC}"
    echo ""
    echo "Next steps:"
    echo "1. Ensure GitHub secrets are configured (see DEPLOYMENT_SETUP.md)"
    echo "2. Push changes to trigger deployment"
    echo ""
    exit 0
else
    echo -e "${RED}❌ Some checks failed. Please fix the issues above.${NC}"
    echo ""
    echo "Quick fix commands:"
    echo ""
    
    if [ "$all_apis_ok" = false ]; then
        echo "# Enable all required APIs:"
        echo "gcloud services enable artifactregistry.googleapis.com run.googleapis.com cloudbuild.googleapis.com iam.googleapis.com --project=$PROJECT_ID"
        echo ""
    fi
    
    if [ "$sa_exists" = false ]; then
        echo "# Create service account:"
        echo "gcloud iam service-accounts create github-actions-deployer \\"
        echo "  --display-name='GitHub Actions Deployer' \\"
        echo "  --project=$PROJECT_ID"
        echo ""
    fi
    
    if [ "$sa_exists" = true ] && [ "$all_roles_ok" = false ]; then
        echo "# Grant required roles:"
        cat << 'EOF'
SA_EMAIL="github-actions-deployer@${PROJECT_ID}.iam.gserviceaccount.com"
gcloud projects add-iam-policy-binding $PROJECT_ID --member="serviceAccount:$SA_EMAIL" --role="roles/artifactregistry.admin"
gcloud projects add-iam-policy-binding $PROJECT_ID --member="serviceAccount:$SA_EMAIL" --role="roles/run.admin"
gcloud projects add-iam-policy-binding $PROJECT_ID --member="serviceAccount:$SA_EMAIL" --role="roles/iam.serviceAccountUser"
EOF
        echo ""
    fi
    
    exit 1
fi

