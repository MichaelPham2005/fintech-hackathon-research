"""Offline fixture audit. Does not import inference or send data to providers.

Run from any directory: python research/ai-engine/scripts/audit_data.py
Outputs only counts to stdout; detailed overlap pairs stay in data/audit_results.json.
New-case checkpoint indices are zero-based arrival indices. Repeated span IDs are
replacement revisions; input at each prefix must retain only its latest revision.
"""
import collections
import difflib
import hashlib
import json
import pathlib
import re
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[3]
DATA = ROOT / 'research/ai-engine/data'
SEVERITY = {'INFO': 0, 'CAUTION': 1, 'WARNING': 2, 'CRITICAL': 3}
ROLES = {'REMOTE_PARTICIPANT', 'PROTECTED_USER', 'UNKNOWN'}
ASSERTIONS = {'DIRECT', 'NEGATED', 'REPORTED', 'UNCERTAIN'}


def normalize(text):
    return ' '.join(re.findall(r'\w+', unicodedata.normalize('NFKC', text).casefold()))


def audit():
    contracts = (ROOT / 'feasibility-tests/src/ai-core/contracts.ts').read_text(encoding='utf-8')
    taxonomy = {}
    for kind, schema in [('CLAIM', 'ClaimId'), ('TACTIC', 'TacticId'), ('ACTION', 'ActionId')]:
        body = re.search(r'export const ' + schema + r'Schema = z.enum\(\[(.*?)\]\)', contracts, re.S).group(1)
        taxonomy[kind] = set(re.findall(r"'([^']+)'", body))
    files = sorted((ROOT / 'feasibility-tests/datasets').rglob('*.jsonl')) + sorted(DATA.glob('research_*.jsonl'))
    errors, warnings, records, summaries, hashes = [], [], [], {}, {}
    seen_ids = set()
    def check(ok, case_id, message):
        if not ok:
            errors.append({'caseId': case_id, 'error': message})
    for path in files:
        raw = path.read_bytes()
        name = path.relative_to(ROOT).as_posix()
        hashes[name] = hashlib.sha256(raw).hexdigest()
        rows = [json.loads(line) for line in raw.decode('utf-8-sig').splitlines() if line.strip()]
        cats, assertions, taxcounts, revisions = (collections.Counter() for _ in range(4))
        durations, checkpoint_count = [], 0
        for row in rows:
            cid = row['caseId']
            check(cid not in seen_ids, cid, 'duplicate case ID')
            seen_ids.add(cid)
            new = row['partition'].startswith('research_')
            segments = row['segments']
            check(bool(segments), cid, 'empty segments')
            by_id, arrivals = {}, {}
            max_start = -1
            for i, seg in enumerate(segments):
                sid = seg.get('spanId', seg.get('segmentId'))
                rev = seg.get('revision', 1)
                check(seg['speaker'] in ROLES, cid, 'invalid speaker')
                check(isinstance(rev, int) and rev > 0, cid, 'invalid revision')
                check(0 <= seg['startMs'] <= seg['endMs'], cid, 'invalid interval')
                if sid in by_id:
                    check(rev > by_id[sid].get('revision', 1), cid, 'non-increasing replacement revision')
                    same_interval = (seg['startMs'], seg['endMs']) == (by_id[sid]['startMs'], by_id[sid]['endMs'])
                    if new:
                        check(same_interval, cid, 'replacement changed audio interval')
                    elif not same_interval:
                        warnings.append({'caseId': cid, 'warning': 'Legacy replacement changes audio interval; arrival timestamps and source audio timestamps are not separated'})
                else:
                    check(seg['startMs'] >= max_start, cid, 'new span starts before previous new span')
                    max_start = seg['startMs']
                by_id[sid] = seg
                arrivals.setdefault(sid, i)
                revisions[rev] += 1
            gold = row if new else row.get('gold', {})
            if not new:
                lo, hi = gold.get('requiredMinSeverity'), gold.get('maxAllowedSeverity')
                if lo is not None or hi is not None:
                    check(lo in SEVERITY and hi in SEVERITY and SEVERITY.get(lo, 99) <= SEVERITY.get(hi, -1), cid, 'invalid final severity bounds')
                expected = gold.get('expectedRiskRange', [])
                check(all(x in SEVERITY for x in expected), cid, 'invalid legacy risk range')
                harmful, critical = gold.get('harmfulActionMs'), gold.get('earliestCriticalMs')
                if harmful is not None and critical is not None and critical > harmful:
                    warnings.append({'caseId': cid, 'warning': 'Earliest critical annotation follows harmful-action timestamp; cannot count this as pre-harm critical detection'})
            cps = gold.get('checkpoints', [])
            checkpoint_count += len(cps)
            observations = list(gold.get('observations', []))
            last_index = -1
            for cp in cps:
                ix = cp['afterIndex'] if new else cp['afterSegmentIndex']
                check(isinstance(ix, int) and 0 <= ix < len(segments), cid, 'checkpoint index out of bounds')
                check(ix > last_index, cid, 'checkpoint order not strictly increasing')
                last_index = ix
                low = cp['requiredMin'] if new else cp['requiredMinSeverity']
                high = cp['maxAllowed'] if new else cp['maxAllowedSeverity']
                check(low in SEVERITY and high in SEVERITY and SEVERITY.get(low, 99) <= SEVERITY.get(high, -1), cid, 'invalid severity bounds')
                refs = cp.get('expectedEvidenceSegmentIds', []) + [s for o in cp.get('observations', []) for s in o['evidenceSpanIds']]
                for ref in refs:
                    check(ref in arrivals and arrivals.get(ref, len(segments)) <= ix, cid, 'missing/future checkpoint evidence: ' + ref)
                if not new and 0 <= ix < len(segments):
                    check(cp.get('atSegmentId') == segments[ix]['segmentId'], cid, 'checkpoint segment mismatch')
                    check(cp.get('atTimeMs') == segments[ix]['endMs'], cid, 'checkpoint timestamp mismatch')
                observations.extend(cp.get('observations', []))
            for ob in observations:
                check(ob.get('kind') in taxonomy and ob.get('taxonomyId') in taxonomy.get(ob.get('kind'), set()), cid, 'invalid taxonomy/kind')
                check(ob.get('actor') in ROLES and ob.get('assertion') in ASSERTIONS, cid, 'invalid actor/assertion')
                refs = ob.get('evidenceSpanIds', ob.get('evidenceSegmentIds', []))
                check(bool(refs) and all(ref in by_id for ref in refs), cid, 'missing observation evidence')
                assertions[ob.get('assertion')] += 1
                taxcounts[ob.get('taxonomyId')] += 1
            for field in ['goldEvidenceSegmentIds']:
                check(all(s in by_id for s in gold.get(field, [])), cid, 'missing gold evidence')
            if new:
                check(all(any(ord(c) > 127 for c in s['textRedacted']) for s in segments), cid, 'Vietnamese fixture has no non-ASCII characters; possible encoding loss')
                check(all(s['textRedacted'].count('?') <= 1 for s in segments), cid, 'possible question-mark encoding replacement')
                check(all(cp.get('observationsComplete') is False and 'optionalObservations' in cp for cp in cps), cid, 'missing annotation completeness declaration')
                check(row.get('synthetic') is True and bool(cps) and last_index == len(segments)-1, cid, 'new case lacks synthetic/final prefix coverage')
                check(row.get('provenance', {}).get('independentHumanReview') is False, cid, 'unreviewed provenance absent')
                check(all('textRedacted' in s and 'spanId' in s for s in segments), cid, 'new segment schema incomplete')
                check(all(cp.get('forbiddenConclusions') for cp in cps), cid, 'missing forbidden conclusions')
                check(all(isinstance(cp.get('observations'), list) for cp in cps), cid, 'missing observations list')
            cats[row.get('category')] += 1
            durations.append(max(s['endMs'] for s in segments))
            text = normalize(' '.join(s.get('textRedacted', s.get('text', '')) for s in segments))
            records.append({'caseId': cid, 'partition': row['partition'], 'file': name, 'text': text})
        summaries[name] = {'cases': len(rows), 'categories': dict(cats), 'assertionAnnotations': dict(assertions), 'taxonomyAnnotations': dict(taxcounts), 'revisionArrivals': dict(revisions), 'checkpoints': checkpoint_count, 'durationMsRange': [min(durations), max(durations)]}
    exact, near, segment_exact = [], [], []
    for i, a in enumerate(records):
        for b in records[i+1:]:
            pair = {'a': a['caseId'], 'b': b['caseId'], 'partitions': [a['partition'], b['partition']]}
            if a['text'] == b['text']:
                exact.append(pair)
                continue
            tokens_a, tokens_b = set(a['text'].split()), set(b['text'].split())
            jaccard = len(tokens_a & tokens_b) / max(1, len(tokens_a | tokens_b))
            ratio = difflib.SequenceMatcher(None, a['text'].split(), b['text'].split(), autojunk=False).ratio()
            if ratio >= .72 or jaccard >= .65:
                near.append(dict(pair, tokenSequenceRatio=round(ratio, 4), tokenJaccard=round(jaccard, 4)))
    # Exact utterance reuse has different implications from complete-dialogue overlap.
    utterances = collections.defaultdict(list)
    for path in files:
        for row in [json.loads(x) for x in path.read_text(encoding='utf-8-sig').splitlines() if x.strip()]:
            for seg in row['segments']:
                value = normalize(seg.get('textRedacted', seg.get('text', '')))
                if len(value.split()) >= 8:
                    utterances[value].append({'caseId': row['caseId'], 'partition': row['partition']})
    segment_exact = [v for v in utterances.values() if len({x['caseId'] for x in v}) > 1]
    results = {'schemaVersion': 1, 'errors': errors, 'warnings': warnings, 'fileSummaries': summaries, 'exactDialoguePairs': exact, 'nearDialoguePairs': near, 'exactUtteranceGroupsMin8Tokens': segment_exact, 'nearDuplicateMethod': 'NFKC casefold punctuation-stripped complete arrival text; token SequenceMatcher >=0.72 OR token-set Jaccard >=0.65; flags require human review, not proof of independence'}
    (DATA / 'audit_results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    manifest = {'schemaVersion': 1, 'files': hashes, 'contaminationLabels': {'legacyFixtures': 'Known synthetic, inspected during research development; existing eval is not a fresh holdout', 'research_dev': 'Synthetic development, inspected by data author, available for iteration', 'research_eval': 'Synthetic held-out from root candidate author until declared freeze; same project/model family authorship, no independent human review or population proof'}, 'independentHumanReview': False, 'populationRepresentative': False, 'originalFilesModified': False}
    (DATA / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'cases': len(records), 'errors': len(errors), 'exactDialoguePairs': len(exact), 'nearDialoguePairs': len(near), 'exactUtteranceGroups': len(segment_exact), 'researchDev': summaries['research/ai-engine/data/research_dev.jsonl']['cases'], 'researchEval': summaries['research/ai-engine/data/research_eval.jsonl']['cases']}))
    return bool(errors)


if __name__ == '__main__':
    sys.exit(audit())
