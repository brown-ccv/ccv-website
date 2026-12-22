# CCV Website

This is the website for the Center of Computation and Visualization at Brown University.

## Getting Started

### Environment Variables

Copy the example file to `.env.local` in your project root and fill in the values:

```bash
cp .env.local.example .env.local
```

`.env.local.example` documents every variable the app reads. This configuration is for
local development. The master key is used to build and upload the search index,
while the search key is used by the frontend to query the Meilisearch instance.
It is okay for the master key and the search key to be the same random value
locally.

In production, these values will be overridden by secrets stored in Github.

### Install Dependencies

```bash
npm install
```

Meilisearch

```bash
# For macOS
brew install meilisearch
```

Or download the binary directly from
the [Meilisearch releases page](https://www.meilisearch.com/docs/learn/getting_started/installation).

### Authenticate with Google Cloud

This project interacts with Google Cloud services (e.g., Google Cloud Secret
Manager). To allow your local development environment to access these services,
we
use [Application Default Credentials (ADC)](https://cloud.google.com/docs/authentication/application-default-credentials).
ADC enables your application to automatically find credentials without
requiring hardcoded keys.

You'll need the gcloud-cli (Google Cloud CLI) installed. If you don't have it,
you can install it. For macOS/Linux users, Homebrew is a convenient option:

```bash
# For macOS
# https://formulae.brew.sh/cask/gcloud-cli
brew install gcloud-cli
```

Once `gcloud-cli` is installed, log in to set up your Application
Default Credentials for your user account:

```bash
gcloud auth application-default login
```

> [!IMPORTANT]
> Important Note on Service Accounts: While gcloud auth application-default
> login sets up user credentials for ADC, in production environments (like
> Firebase App Hosting), a dedicated service account is typically used for
> authentication. This ensures your application has only the necessary
> permissions and improves security. Your local setup emulates this
> access pattern.

### Build

Before running the development server, it's recommended to build the project. This
compiles the Next.js application for production and can help catch configuration
errors or issues early.

This step also copies images from the content folder into the public directory.
You don't need to run this command every time you develop locally, but if you
make changes to images in the content folder, you'll want to rebuild.

```bash
npm run build
```

### Run the Development Server

#### Testing Search Locally with Meilisearch

In a separate terminal, run:

```bash
# From the project root, remove old Meilisearch data
rm -rf -- ./data.ms
# Load environment variables and start Meilisearch
export $(cat .env.local | xargs) && meilisearch --master-key="$MEILISEARCH_MASTER_KEY"
```

> [!IMPORTANT]
> Replace `MEILISEARCH_MASTER_KEY` with the actual master key value from your
> `.env.local` file. This command starts a local Meilisearch instance with
> the specified master key, allowing you to test search functionality
> during development. This does not affect the production Meilisearch instance,
> which is hosted separately on Google Cloud Run.
> Keep this terminal running while developing!

In your **main** terminal:

```bash
# Build search index from MDX files
npm run search:build

# Upload to Meilisearch
npm run search:upload

# Or do both at once
npm run search:index
```

The `search:build` step parses all MDX content and generates a search index
file. The `search:upload` step takes that index and uploads it to your local
Meilisearch instance using the master key for authentication. The combined
`search:index` command performs both steps sequentially.

The build takes about 20 seconds to run, and the upload is usually very fast.
Once complete, you can test search functionality in your local development
environment.

#### Local Development

Start the app:

```bash
npm run dev
```

## Hosting

Hosting created from [CCV Hosting Preview Repo](https://github.com/brown-ccv/test-app-hosting-preview)

Containerized in Docker, stored in an image on Google Artifact Registry, and
run via Google Cloud run (Project
ID: `ccv-website-next`).
Secrets are in [Google Cloud Secret Manager](https://console.cloud.google.com/security/secret-manager).

## Meilisearch Deployment

This project uses a self-hosted Meilisearch instance on Google Cloud Run for
site-wide search functionality.

Making changes to the Meilisearch deployment is done via the GitHub Actions
workflow `release.yaml`. This means that changes to the search UI, indexing
logic, or search configuration will **only** appear on the live site
(not in App Preview).

### Deploy Meilisearch

1. Go to the **Actions** tab in GitHub
2. Select **"Deploy Meilisearch"** workflow
3. Click **"Run workflow"** → **"Run workflow"** (green button)
4. Wait for deployment to complete (~2-3 minutes)
5. Copy the Meilisearch URL from the workflow logs (e.g., `https://meilisearch-xxxxx.a.run.app`)

### Add Meilisearch Host to Secrets

Add another secret with the deployed URL:

- **Name:** `MEILISEARCH_HOST`
- **Value:** The URL from step 3 (e.g., `https://meilisearch-xxxxx.a.run.app`)

### Generate Search API Key

> [!IMPORTANT]
> You will need to make sure your `.env.production` file contains the correct `MEILISEARCH_HOST` and `MEILISEARCH_MASTER_KEY` values before running the setup script.

Run the setup script locally to create a search-only API key:

```bash
# Reads MEILISEARCH_HOST and MEILISEARCH_MASTER_KEY from .env.production
npm run search:setup-key
```

This will output a search-only API key. Copy it for the next step.

### Add Search Key to Secrets

Add the final secret:

- **Name:** `MEILISEARCH_SEARCH_KEY`
- **Value:** The key generated in previous step

Optionally also store the printed UID as `MEILISEARCH_SEARCH_KEY_UID`; it is
needed to delete the key when rotating it.

## Verification

After setup, you should have these three secrets configured. Workflows pass
them to the build as `NEXT_PUBLIC_MEILISEARCH_HOST` and
`NEXT_PUBLIC_MEILISEARCH_SEARCH_KEY`:

- ✅ `MEILISEARCH_HOST` - Cloud Run URL
- ✅ `MEILISEARCH_MASTER_KEY` - Master key for indexing
- ✅ `MEILISEARCH_SEARCH_KEY` - Public search-only key

The next deployment will automatically:

1. Build a search index from all MDX content
2. Upload it to your Meilisearch instance
3. Enable search functionality in production

## Maintenance

### When to Re-run the Deployment Workflow

You typically only need to deploy Meilisearch **once**.

Re-run the workflow if you need to:

- **Upgrade Meilisearch version** - Edit the workflow to change the version tag
- **Scale resources** - Modify memory/CPU settings in the workflow
- **Change regions** - Deploy to a different GCP region
- **Disaster recovery** - Rebuild a corrupted or deleted instance

### Monitoring

Check your Meilisearch instance health:

```bash
curl $MEILISEARCH_HOST/health
```

View indexed documents:

```bash
curl $NEXT_PUBLIC_MEILISEARCH_HOST/indexes/pages/stats \
  -H "Authorization: Bearer $MEILISEARCH_MASTER_KEY"
```

### Cost Considerations

The Meilisearch instance runs on Cloud Run with:

- **2 GB RAM, 2 CPUs** (configurable in workflow)
- **Minimum 1 instance** (always running for fast search)
- Estimated cost: ~$15-30/month depending on traffic

To reduce costs, you can modify the workflow to use `--min-instances 0`, but
this will add cold-start delays to searches.

## Troubleshooting

### "Authorization header is missing" during build

Ensure all three secrets are set correctly. The build process needs `NEXT_PUBLIC_MEILISEARCH_HOST`
and `MEILISEARCH_MASTER_KEY` to upload the search index.

### Search returns no results

The index might not be populated. Manually trigger a reindex:

```bash
# From your local environment with secrets configured
npm run search:index
```

Or trigger via the API (requires master key):

```bash
curl -X POST $MEILISEARCH_HOST/api/search/sync \
  -H "Authorization: Bearer $MEILISEARCH_MASTER_KEY"
```

### Meilisearch instance is down

Check Cloud Run logs:

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Navigate to **Cloud Run** → **meilisearch** service
3. Check **Logs** tab for errors

Redeploy if needed using the GitHub Actions workflow.

## Secrets and Key Rotation

### Where secrets live

GitHub repository secrets (used by workflows):

| Secret                            | Used by                                                                  |
| --------------------------------- | ------------------------------------------------------------------------ |
| `GCP_SA_KEY`                      | Every workflow that talks to GCP (deploys, search index, pa11y)          |
| `MEILISEARCH_HOST`                | Builds, search indexing, pa11y                                           |
| `MEILISEARCH_MASTER_KEY`          | Search indexing; `MEILI_MASTER_KEY` on the Meilisearch Cloud Run service |
| `MEILISEARCH_SEARCH_KEY`          | Builds, passed as `NEXT_PUBLIC_MEILISEARCH_SEARCH_KEY`                   |
| `MEILISEARCH_SEARCH_KEY_UID`      | Not read by workflows; needed to delete the search key when rotating it  |
| `CCV_WEBSITE_STATUS_GITHUB_TOKEN` | `pa11y.yaml`, to post the accessibility report comment on PRs            |

Google Cloud Secret Manager (project `ccv-website-next`):

| Secret          | Used by                                                                |
| --------------- | ---------------------------------------------------------------------- |
| `myGithubToken` | `src/lib/get-open-issues.tsx` and `src/lib/get-documentation-files.ts` |

Unless noted, the steps below use the
[Google Cloud console](https://console.cloud.google.com) (project
`ccv-website-next`) and the GitHub web UI.

**To update a GitHub secret:** in the repository, go to **Settings → Secrets
and variables → Actions**, click the pencil icon next to the secret, paste the
new value and click **Update secret**.

**To rebuild the site:** after any rotation, go to **Actions → Deploy Release
App**, open the latest run and click **Re-run all jobs** (or push to `main`).
The `NEXT_PUBLIC_*` values are baked into the Docker image at build time, so the
live site keeps old values until it is rebuilt. Open PR previews need a new push.

### Meilisearch master key

Every Meilisearch API key is derived from the master key, so rotating the
master key also changes the search key's value (its UID stays the same).

1. Generate a random value of at least 16 characters, for example with a
   password manager. Avoid commas: the **Deploy Meilisearch** workflow passes
   environment variables as a comma-separated list.
2. Update the GitHub secret `MEILISEARCH_MASTER_KEY`.
3. Apply it to the Meilisearch service. Either run **Actions → Deploy
   Meilisearch → Run workflow** (this also redeploys the pinned image version),
   or in the Cloud console:
   1. Go to **Cloud Run → Services → meilisearch**.
   2. Click **Edit & deploy new revision**.
   3. Under the container's **Variables & Secrets** tab, replace the value of
      `MEILI_MASTER_KEY`.
   4. Click **Deploy**.

   Index data lives in the Cloud Storage bucket and is kept.

4. Get the new search key value. Meilisearch has no web console, so this step
   uses the project's script: put `MEILISEARCH_HOST` and the new
   `MEILISEARCH_MASTER_KEY` in `.env.production`, then run
   `npm run search:setup-key`. It finds the existing "Public Search Key" and
   prints its new value.
5. Update the GitHub secret `MEILISEARCH_SEARCH_KEY`.
6. Rebuild the site, then delete `.env.production`.
7. Search on the live site to confirm it returns results.

### Meilisearch search key only

`search:setup-key` reuses an existing key, so the old key must be deleted
first. Meilisearch has no web console, so this needs its API:

```bash
curl -X DELETE "$MEILISEARCH_HOST/keys/$MEILISEARCH_SEARCH_KEY_UID" \
  -H "Authorization: Bearer $MEILISEARCH_MASTER_KEY"
```

Then follow steps 4–7 above, and also update the GitHub secret
`MEILISEARCH_SEARCH_KEY_UID` with the new UID the script prints.

### `GCP_SA_KEY`

This is a JSON key for the `github-actions` service account.

1. In the Cloud console, go to **IAM & Admin → Service Accounts** and click
   `github-actions@ccv-website-next.iam.gserviceaccount.com`.
2. Open the **Keys** tab and click **Add key → Create new key**, choose
   **JSON** and click **Create**. The key file downloads to your computer.
3. Open the file, copy its entire contents and paste them into the GitHub secret
   `GCP_SA_KEY`.
4. Re-run a workflow that authenticates to Google Cloud (for example **Deploy
   Release App**) and confirm it passes.
5. Back on the **Keys** tab, delete the older keys (compare the creation dates)
   with the trash icon.
6. Delete the downloaded key file from your computer.

### `CCV_WEBSITE_STATUS_GITHUB_TOKEN`

A GitHub personal access token used only to post pa11y comments on PRs.

1. Signed in as the account that owns the token, go to **Settings → Developer
   settings → Personal access tokens** and regenerate it (a fine-grained token
   scoped to this repository needs **Pull requests: Read and write**).
2. Update the GitHub secret `CCV_WEBSITE_STATUS_GITHUB_TOKEN`.
3. Push to a PR and confirm the pa11y comment updates.

### `myGithubToken` (Secret Manager)

A GitHub personal access token with read access to the `ccv-status`
repositories and `ccv-documentation-public`.

> **The same token is also stored in the `ccv-status` Google Cloud project.**
> Regenerating it on GitHub immediately invalidates the old value everywhere,
> so update Secret Manager in **both** `ccv-website-next` and `ccv-status`, or
> the other project starts failing with `401 Bad credentials`.

1. Regenerate the token on GitHub (or create a new one with the same access)
   and copy its value.
2. In the Cloud console, select the `ccv-website-next` project, go to
   **Security → Secret Manager** and click `myGithubToken`.
3. Click **New version**, paste the token as the secret value and click **Add
   new version**.
4. Switch to the `ccv-status` project and add the same value as a new version
   of its GitHub token secret.
5. The code reads `versions/latest`, so new builds and server instances use it.
   Within a few minutes, confirm the homepage status banner and the
   documentation pages load. A failed fetch only appears in the Cloud Run logs
   as `Failed to fetch GitHub issues`; the banner still shows "All Services
   Operational".
6. In each secret's version list, open the old version's actions menu and choose
   **Disable**. If you created a new token rather than regenerating, revoke the
   old one on GitHub.

## Accessibility

### Pa11y

This repo uses [pa11y-ci](https://github.com/pa11y/pa11y-ci) in order to help
to prevent accessibility issues reaching
production. You can run `next dev` and then in a separate terminal run:

```ssh
pa11y-ci --sitemap http://localhost:3000/sitemap
```

This accessibility tool is also run on every PR and comments on the PR with
any Pass/Fail information.

### Wave

[Wave](https://wave.webaim.org/extension/)
is a web extension that we use to confirm page hierarchy,
tabbing, and dynamic content changes.

## Website Carbon Footprint

This site aims to be environmentally conscious. We use
the [Website Carbon Calculator](https://www.websitecarbon.com/)
to measure our digital carbon footprint.

## Analytics

This project uses Google Analytics. The container name is ccv-website-next_1. Use
[Google Tag Manager](https://support.google.com/tagmanager/answer/14842872?hl=en&ref_topic=15191151&sjid=3017510881481598742-NA)
to set up and manage tags without managing the code further.
