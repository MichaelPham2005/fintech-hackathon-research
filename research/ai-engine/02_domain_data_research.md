# Vietnamese domain and data research

Research review: 2026-11-30. Research artifacts only; no production taxonomy changes, external inference calls, raw conversations, private victim data or scam-generation tasks.

## Findings grounded in sources

The existing `docs/03_scam_taxonomy.md` and `docs/04_vietnam_scam_knowledge_base.json` were the starting point. Their five families remain context hypotheses, not mutually exclusive labels or prevalence rankings. This pass re-read six seed sources and added official bank guidance. Full source metadata, dates, evidence type and limitations are in [domain_sources.json](domain_sources.json).

| Source | What was verified | Important limit |
|---|---|---|
| [S02: Ministry of Public Security](https://www.bocongan.gov.vn/bai-viet/canh-bao-thu-doan-lua-dao-bat-coc-online-nham-vao-nguoi-tre-1793524412) | Full text, published 2026-11-01; investigation pretexts, isolation and money demands | Guidance is not a transcript benchmark or universal statement that officials never call |
| [S04: National Children's Hospital](https://benhviennhitrunguong.gov.vn/canh-bao-tro-lua-phu-huynh-con-dang-cap-cuu-phai-chuyen-tien-ngay.html) | Full text, 2023-03-15; independent school/hospital verification | Historical legal excerpts, billing statements and contact numbers are not adopted as current national policy |
| [S06: An Giang Police](https://congan.angiang.gov.vn/canh-giac-thu-doan-chiem-quyen-zalo-dung-ai-gia-mao-nguoi-quen-de-lua-dao) | Full text, 2026-11-27; familiar account/voice impersonation and independent checking | No transcript-only synthetic-voice detector or accuracy evidence |
| [S07: People's Police Academy](https://hvcsnd.bocongan.gov.vn/bo-giao-duc-va-dao-tao-canh-bao-lua-dao-lien-quan-den-cac-chuong-trinh-trao-doi-sinh-vien-va-du-hoc-13141) | Full text, 2025-06-03; reproduces ministry education advisory | S07/S08/S09 share an advisory lineage; do not count three independent incidents |
| [S10: Ministry of Public Security](https://www.bocongan.gov.vn/bai-viet/kip-thoi-ngan-chan-nguoi-dan-chuyen-hon-100-trieu-dong-cho-doi-tuong-lua-dao-1792405693) | Full text, 2026-10-18; task/commission payment and withdrawal conditions | Selected reported case is not a national rate or proof of any current caller's intent |
| [S12: MoMo help](https://www.momo.vn/hoi-dap/nhan-biet-dau-hieu-lua-dao-nhu-the-nao) | Full text, publication date absent; account-secret protection | Service-specific; page body and footer list different outbound-contact sets, so no number whitelist is copied |
| [D_BANK: Vietcombank](https://www.vietcombank.com.vn/KHCN/Truy-cap-nhanh/Tin-noi-bat/Articles/2024/04/08/CANH-BAO-GIAO-DICH-AN-TOAN) | Full text; displayed 2024-04-05, different from URL path; credential and impersonated-app safety | Safety guidance does not prove malware, intent or compromise in an individual call |

Previously excerpt-only S02, S06, S07 and S10 were accessible in this pass. That updates research evidence status only; seed files were left unchanged. Other seed sources were not independently refreshed here.

## Academic and dataset leads

| Lead | Evidence reviewed | Suitable next use and limitations |
|---|---|---|
| [Telephone Scam Signatures](https://github.com/aliderakhsh/Detecting-Telephone-based-Social-Engineering-Attacks-using-Scam-Signatures-Dataset), related DOI 10.1145/3445970.3451152 | Author README describes five spreadsheets with 15 volunteer-generated conversations each | Small constructed corpus for annotation ideas; verify license/language before reuse. NSF paper mirror returned 502; no full-paper or data audit |
| [PsyScam](https://aclanthology.org/2025.findings-emnlp.675/), Findings EMNLP 2025 | Official abstract and publication metadata: psychological-technique annotations of scam reports | Study annotation dimensions; retrospective reports are not live transcript prefixes. No generation/completion tasks adopted; no full-paper claims inferred |
| [Vietnamese SMS sample](https://huggingface.co/datasets/trannguyenthaituan/vietnamese_sms_phishing_sample) | Author card reports 300 SMS, CC BY 4.0 and sanitization controls | Possible channel-transfer diagnostic after independent privacy and duplication audit. Author claims remain unaudited; SMS cannot establish dialogue performance |
| [ViScamDial submission](https://github.com/Anonymous-Submission-xyz123/ViScamDial_Submission_ARR2026) | Anonymous README describes synthetic samples, translated data and a claimed real-call subset | Lead only. Review status, license, consent and real-call provenance unresolved; do not ingest the real-call subset |

No dataset rows were copied or downloaded, and no permission to collect real calls is implied. Search discovery can surface low-quality datasets; public hosting is not evidence of consent, representative sampling or reliable labels. This bounded review did not establish the existence or absence of a public, consented, representative Vietnamese telephone-scam corpus.

## Research hypotheses, distinct from facts

H1: Institutional constraints may improve distinction between an observed request and a context keyword. H2: Contrastive legitimate counterparts may reduce false positives. H3: Attribution and prefix-only annotation may reduce future-step hallucinations. None has been demonstrated by this research; evaluate against K0 on identical fixtures and decoding settings.

Use authored, short defensive summaries for the initial experiment. Include legitimate calls, ambiguous calls, reported/negated requests, corrections, and unresolved identities. Split by scenario/template lineage; keep exact and near duplicates across train/dev/test out. Synthetic examples are stress tests, not external validation. Report unsupported findings, missed observed requests, false-positive rate, abstention and evidence-span quality; do not present model scores as calibrated fraud probabilities.

## Open gaps

Current institution-specific procedures and contact routes need pre-release checking. Real-call collection requires a separate consent/privacy protocol. Regional Vietnamese, ASR errors, code switching, speaker attribution and acoustic spoofing remain untested. The advisories establish useful safety context, not coverage completeness, prevalence or measured detection benefit.
