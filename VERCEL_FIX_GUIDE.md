# 🔧 Fixing WebSocket Connection on Vercel Production

## 🐛 The Problem

Your production deployment at `https://skribl.vercel.app` is failing to connect to the backend because:

1. ❌ **`vercel.json`'s `build.env` doesn't work for Vite projects**
2. ❌ **The `.env` file had a trailing slash** (fixed now in local)
3. ⚠️ **Vercel is building with `VITE_SERVER_URL=undefined`**, falling back to `localhost:8000`

## ✅ The Solution

You MUST set `VITE_SERVER_URL` in **Vercel Dashboard** (not in code).

---

## 📋 Step-by-Step Fix

### Step 1: Go to Vercel Dashboard
```
https://vercel.com/dashboard
```

### Step 2: Select Your Project
Click on **"skribl"** (or whatever your project is named)

### Step 3: Navigate to Environment Variables
```
Settings (tab) → Environment Variables (sidebar)
```

### Step 4: Add the Environment Variable
Click **"Add New"** and enter:

| Field | Value |
|-------|-------|
| **Key** | `VITE_SERVER_URL` |
| **Value** | `https://skrible-server-621851199274.us-central1.run.app` |
| **Environment** | ✅ Production<br>✅ Preview<br>✅ Development |

⚠️ **CRITICAL: NO TRAILING SLASH!**

**WRONG:**
```
https://skrible-server-621851199274.us-central1.run.app/
                                                       ↑ NO!
```

**CORRECT:**
```
https://skrible-server-621851199274.us-central1.run.app
```

### Step 5: Save
Click **"Save"** button

### Step 6: Trigger Redeploy
1. Go to **"Deployments"** tab
2. Find your latest deployment
3. Click the **"..."** (three dots menu)
4. Select **"Redeploy"**
5. Confirm the redeploy

### Step 7: Wait for Build
- Build will take 1-2 minutes
- You'll see a green checkmark when complete

### Step 8: Verify It Works
Open your production site:
```
https://skribl.vercel.app
```

**Check browser console:**
```javascript
// You should see:
✅ Socket connected: abc123xyz...

// Instead of:
❌ WebSocket connection failed
```

---

## 🔍 Why This Happened

### Vite's Build Process
Vite **bakes environment variables into the JavaScript at build time**:

```javascript
// At build time, Vite replaces this:
const SERVER_URL = import.meta.env.VITE_SERVER_URL

// With the actual value:
const SERVER_URL = "https://skrible-server-621851199274.us-central1.run.app"
```

If `VITE_SERVER_URL` is not set during the build, it becomes:
```javascript
const SERVER_URL = undefined || 'http://localhost:8000'
//                    ↑
//                This is baked into your production bundle!
```

### Why `vercel.json` Doesn't Work
The `build.env` in `vercel.json` is for **runtime** environment variables, not **build-time** variables. Vite needs the variables **during the build step**, which requires Vercel Dashboard configuration.

---

## ✅ Verification Checklist

After redeploying, verify:

- [ ] Open `https://skribl.vercel.app` in browser
- [ ] Open DevTools Console (F12)
- [ ] Look for `"✅ Socket connected"` message
- [ ] Status bar should show "Connected" (not "Connecting...")
- [ ] Create/join a room works
- [ ] No WebSocket errors in console

---

## 🚨 Common Mistakes

### ❌ Mistake 1: Adding Trailing Slash
```
VITE_SERVER_URL=https://skrible-server-621851199274.us-central1.run.app/
                                                                       ↑ BAD!
```
This will cause Socket.IO to try: `wss://...run.app//socket.io/` (double slash = 404)

### ❌ Mistake 2: Only Setting in `vercel.json`
`vercel.json` `build.env` is ignored by Vite. Must use Dashboard.

### ❌ Mistake 3: Not Redeploying
Environment variables only apply to **new builds**. You must redeploy!

### ❌ Mistake 4: Wrong Environment Selection
Make sure you check **Production**, **Preview**, AND **Development** when adding the variable.

---

## 📊 Quick Test

Run this in your browser console on production:
```javascript
// This will show what's baked into your build
console.log(import.meta.env.VITE_SERVER_URL)

// Expected: "https://skrible-server-621851199274.us-central1.run.app"
// Current:  undefined (that's why it's failing!)
```

---

## 🎯 Summary

| Action | Where | What |
|--------|-------|------|
| ✅ Fixed locally | `.env` file | Removed trailing slash |
| ✅ Cleaned up | `vercel.json` | Removed ineffective `build.env` |
| 🔄 **YOUR ACTION** | **Vercel Dashboard** | **Set `VITE_SERVER_URL` + Redeploy** |

Once you complete the Vercel Dashboard setup and redeploy, your WebSocket connection will work! 🚀

