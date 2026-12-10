This site is deployed to Cloudflare Pages, project `mashaweer`: https://mashaweer-c3j.pages.dev/
A push to this repo does NOT publish the site. GitHub Pages is no longer the host.
Deploy from a clean copy of this repo (no .git): CLOUDFLARE_ACCOUNT_ID=5901a058d166804498671d010238b7fc CLOUDFLARE_API_TOKEN=<token> npx wrangler pages deploy . --project-name=mashaweer --branch=main
The token is in the vault as "Cloudflare API token (Pages deploy, shefo11111)" (Cloudflare Pages: Edit).
Keep this repo serving the real files: installed APKs load /app/ and /version.json from mashaweer-app.github.io, so never replace them with a redirect page.
