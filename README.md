# RMation (Roblox Animation)
1. Put the CONTENTS of this folder at the root of a GitHub repo (keep .github/workflows/build-apk.yml).
2. Actions tab > Build APK > Run workflow.
3. Download the RMation-apk artifact, unzip, install app-debug.apk (Android 10+).

Import in Roblox Studio: right-click ServerStorage > Insert from File > pick the .rbxmx.
Then open the Animation Editor on a matching rig (R6/R15), import that KeyframeSequence and publish it.
(.rbxlx is a place file: open it directly in Studio.)

## AI connection (MCP)
1. Make a free Cloudflare account. Create an API token with the "Edit Cloudflare Workers" template and copy your Account ID.
2. GitHub repo > Settings > Secrets and variables > Actions: add CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
3. Actions > Deploy MCP relay > Run workflow. Copy the workers.dev address from the log.
4. In RMation tap AI, paste the address, tap Connect.
5. Claude: add a custom connector with the Connector URL. ChatGPT: turn on Developer mode, create an app with that URL, No authentication.
Anyone with the Connector URL can edit your open scene. Keep it private.
