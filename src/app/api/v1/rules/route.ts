import { ApiError, okStored } from '@/lib/api/http';
import type { ServerRule, Watch } from '@/lib/api/storageTypes';
import { RULE_LIMITS } from '@/lib/rules/rules';
import { readJson, senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';
import { WATCH_LIMITS, checkSilence, notifyAddress, readServerRule, readWatch, rulesOf, rulesSavedAt, saveRules, watchesOf } from '@/server/watch';

export function GET(request: Request) { return answer(request, () => { const s = storageFor(request); return okStored({ rules: rulesOf(s), watches: watchesOf(s), savedAt: rulesSavedAt(s), passesOn: notifyAddress() !== null }); }); }

/** Replaces the rules and the watched stations. One faulty entry refuses all of them. */
export function PUT(request: Request) {
  return answer(request, async () => {
    const s = storageFor(request), b = (await readJson(request, 1_000_000)) as { rules?: unknown; watches?: unknown } | null, now = Date.now();
    if (!Array.isArray(b?.rules) || b.rules.length > RULE_LIMITS.rules || !Array.isArray(b.watches) || b.watches.length > WATCH_LIMITS.watches) throw new ApiError(400, 'INVALID_BODY', `Send "rules", up to ${RULE_LIMITS.rules}, and "watches", up to ${WATCH_LIMITS.watches}.`);
    const rules = b.rules.map(readServerRule), watches = b.watches.map(readWatch);
    const problems = [...rules.flatMap((r, i) => (r ? [] : [{ at: `rules[${i}]`, message: 'This rule is incomplete. It needs a name, a measure, a limit, a hold and where the limit comes from, and station codes or null.' }])), ...watches.flatMap((w, i) => (w ? [] : [{ at: `watches[${i}]`, message: `Give a station code and whole minutes from ${WATCH_LIMITS.minutes[0]} to ${WATCH_LIMITS.minutes[1]}.` }]))].slice(0, 20);
    if (problems.length) throw new ApiError(400, 'INVALID_BODY', 'Nothing was changed.', undefined, problems);
    saveRules(s, rules as ServerRule[], watches as Watch[], now);
    s.log({ at: now, action: 'Rules replaced', station: '', sender: senderOf(request), result: `${rules.length} rules, ${watches.length} watched stations` });
    checkSilence(s, now);
    return okStored({ rules: rulesOf(s), watches: watchesOf(s), savedAt: now, passesOn: notifyAddress() !== null });
  });
}
