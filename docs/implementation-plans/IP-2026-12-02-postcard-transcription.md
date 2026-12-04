# IP-2026-12-02: Postcard transcription

**Traces to:** [DES-011](../designs/DES-011-postcard-transcription-submission-design.md)  
**Status:** In progress

## Goal

Submit postcard message sides to the OpenAI Batch API with prompt `postcard-transcript/2`, keep one attempt row per submission, and write a Gramps media record, Transcript note, and source when the reply contains a transcript. A complete `YYYY-MM-DD` posting date is written on the media record. `--sync` sends one card through the Responses API without waiting for the batch window.

## Prerequisites

`family_integration` on `127.0.0.1:5433`, Immich, and Gramps. `OPENAI_API_KEY` in `.env.local` before a real submit. A dry run does not need the key.

### OpenAI API key

1. Sign in at [platform.openai.com](https://platform.openai.com). This is the API platform, separate from a ChatGPT subscription.
2. Open **Settings → Billing** and add a payment method. The Batch API refuses requests on an account with no credit.
3. Open **API keys** and choose **Create new secret key**. Name it `immich-curator postcards`. Copy the key when it is shown.
4. Append it to `/home/ian/immich-curator/.env.local` and restrict the file:

```bash
printf '\nOPENAI_API_KEY=%s\n' 'sk-paste-the-key-here' >> /home/ian/immich-curator/.env.local
chmod 600 /home/ian/immich-curator/.env.local
```

5. Confirm the file is untracked and the variable is set, without printing the key:

```bash
cd /home/ian/immich-curator
git check-ignore -v .env.local
node --env-file=.env.local -e "if (!process.env.OPENAI_API_KEY) process.exit(1)"
```

The second command exits 0 when the key is loaded. The name is in `.env.example`. The key is never committed.

## Tasks

1. Table `postcard_transcription_attempts` in [db/family_integration.sql](../../db/family_integration.sql). Apply as `integration_app`. A table created by `postgres` needs `ALTER TABLE postcard_transcription_attempts OWNER TO integration_app`.
2. Pure helpers in `src/lib/postcards/`: attempt numbers, the four-section parser, the counts-as-transcription rule, the JSONL line, and the Gramps create-or-update plan.
3. `npm run postcards:submit` selects message sides tagged `card_message` (filename `card_*_r.jpg` when that tag is absent), skips a completed pair unless `--force`, and never resubmits a pair whose latest row is still `submitted`. `--dry-run` writes `.postcards/batch.jsonl`.
4. `npm run postcards:import` reads a finished batch, stores each attempt by `request_id`, and writes Gramps for a transcription that is not already stored. The picture side is not a media object. A handwritten date is printed and not written onto the media record.

## Verification

- [x] `npm test` (175 tests, including the postcard helpers)
- [x] `eslint` on `src/lib/postcards`, `scripts/postcards`, and `src/lib/gramps/postcards.ts`. `npm run lint` still fails on existing `react-hooks` findings in other files.
- [x] `npm run postcards:submit -- --limit 10 --dry-run` wrote 10 requests (4.4 MB) for pair ids from `2026-12-02_21-20-21` down to `2026-12-02_20-08-23`. Each line is `POST /v1/responses` with prompt `postcard-transcript/1` and a preview data URL.
- [x] `npm run postcards:import` with no open batch prints `No open batches.`
- [ ] Real submit, after `OPENAI_API_KEY` is in `.env.local`: `npm run postcards:submit -- --limit 10`
- [ ] When the batch finishes: `npm run postcards:import`, then confirm in Gramps Web one media object, one Transcript note, and one source per card that returned text. Run the import again and confirm it does not create a second source.

## Out of scope

Sol second-pass automation beyond `--model`, automatic media dates, Correspondence events, citations, and a media object for the picture side.
