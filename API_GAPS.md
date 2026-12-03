# API Gaps Identified During Frontend Development

This document notes endpoints, properties, or backend behaviors that the frontend requires according to `FRONTEND.md`, but which are mocked via MSW pending backend implementation.

## 1. Authentication & Session
- `POST /api/v1/auth/login` -> Returns `{ user, access_token }`.
- `POST /api/v1/auth/register` -> Returns `{ user, access_token }`.
- `POST /api/v1/auth/refresh` -> Exchanges refresh cookie for `{ access_token }`.
- `POST /api/v1/auth/logout` -> Clears auth cookie.
- `GET /api/v1/auth/me` -> Returns current `{ user }`.

## 2. Dashboard
- `GET /api/v1/dashboard/summary?period=30d` -> Returns KPIs:
  - `total_spend_minor`, `budget_limit_minor`, `leads_count`, `avg_cpl_minor`, `target_cpl_minor`, `remaining_budget_minor`
  - `leads_chart` array (`date`, `leads`)
  - `ai_insights` array (`id`, `tag`, `text`, `action_label`, `action_href`, `confidence`)
  - `active_campaigns` list

## 3. Campaigns
- `GET /api/v1/campaigns` -> List campaigns with status, spend, leads, CPL.
- `GET /api/v1/campaigns/{id}` -> Campaign detail with `current_stage`, `spec_hash`.
- `POST /api/v1/campaigns/{id}/pause` & `POST /api/v1/campaigns/{id}/resume` -> Live campaign control without optimistic mutation.
