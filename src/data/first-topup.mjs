// The first top-up a new account is offered, read once per build from the Sandbox rate card (see plans.mjs).
// Importing this module fetches the rate card, so only build-time data (compare tables, guides) imports it; checks and
// unit tests use the functions in plans.mjs.
import { fetchFirstTopupMinUsd, prepaid } from './plans.mjs';

export const FIRST_TOPUP_MIN_USD = await fetchFirstTopupMinUsd();

export const PREPAID = prepaid(FIRST_TOPUP_MIN_USD);
