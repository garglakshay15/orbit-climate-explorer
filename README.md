# Orbit | SC5
Use Node 22.13+ or 24 LTS. From the orbit directory run npm install, npm test, npm run build and npm run dev. Open the printed localhost link. Local lessons work immediately. Optional local AI uses GROQ_API_KEY in .env.local. Never commit that file.

## GitHub and Netlify
Create an empty GitHub repository. From orbit run git init -b main, git add ., git commit -m "Build Orbit classroom explorer", git remote add origin YOUR_REPOSITORY_URL, git push -u origin main.
In Netlify import the GitHub repository. Base directory is the repository root. Build command npm run build, publish dist, functions netlify/functions. Configure GROQ_API_KEY as a secret accessible to Functions. Optionally set GROQ_MODEL to a model enabled on your account. Default openai/gpt-oss-20b uses Groq's API. Both llama-3.3-70b-versatile and llama-3.1-8b-instant are configurable if enabled. Redeploy after changing environment variables.

## Audit
Open the published link in a private window. Verify 5,684 for 2010 to 2025, peak 2016, switch to temperature, check the four city selectors, then download and reimport the example CSV. Inspect the network requests to confirm the browser only sends numerical summaries and a dataset type to /api/explain. Look for Groq-assisted lesson when configured. A local lesson is a fallback, not proof of AI. Check for console errors. Stop edits three hours before submission.

## Data
Exact URLs and snapshot date in src/data.json. GISTEMP v4 J-D annual anomalies relative to 1951–1980, NASA GISS, Lenssen et al. 2024 https://doi.org/10.1029/2023JD040179. NASA Exoplanet Archive Planetary Systems default rows grouped by discovery year, inclusive of the selected year. Group missing in 1993 means zero matching rows. Counts may be revised. City snapshots are annual means from 5,844 complete local days per city, Open-Meteo, ECMWF ERA5 https://doi.org/10.24381/cds.adbb2d47. Historical data refreshes when the city opens. Missing or invalid responses leave the saved series on screen. 
Trend is the least-squares slope per calendar year. Orange fit is descriptive only. Residuals rank by absolute distance from that line. CSV values are unverified, with gaps skipped. Calculations, answer keys and quiz scoring are local. Groq supplies analogies, concept explanations and hints only. The response cache lasts for the open page and warm server instance.
