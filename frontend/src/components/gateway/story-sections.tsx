import Link from 'next/link';
import { ArrowRight, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { IntentionDemo } from './forensics-preview';
import { PipelineExplorer } from './pipeline-explorer';
import { CostStructureChart, LatencyComparisonChart } from './story-charts';
import { businessEcosystem, references, scamVectors } from './story-data';
import { AnimatedMetric } from './story-motion';
import {
  BusinessEcosystemDiagram,
  DefenseGapDiagram,
  MarketMetricsGrid,
  RealCaseVisual,
  RoadmapTimeline,
} from './story-visuals';

const copy = vi.landing.redesign;

export function SourceLink({ id }: { id: (typeof references)[number]['id'] }) {
  const source = references.find((item) => item.id === id)!;
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      className="source-link"
      aria-label={`${id}: ${source.title}`}
    >
      {`${copy.openBracket}${id}${copy.closeBracket}`}
    </a>
  );
}

export function ProblemMarketSection() {
  return (
    <section className="story-act" id="van-de" aria-labelledby="market-title">
      <div className="section-intro">
        <p className="act-label">{copy.problemActLabel}</p>
        <h2 id="market-title">
          {copy.problemTitleLine1}
          <br />
          {copy.problemTitleLine2}
        </h2>
        <p className="story-intro">{copy.problemIntro}</p>
      </div>

      <RealCaseVisual />
      <MarketMetricsGrid />

      <div className="vectors-strip">
        <h3 className="vectors-strip-title">
          {copy.vectorsTitle} <SourceLink id="R2" />
        </h3>
        <div className="vector-grid">
          {scamVectors.map((vector) => (
            <div key={vector.title} className="vector-card">
              <h4>
                {vector.title} <SourceLink id={vector.refId} />
              </h4>
              <p>{vector.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CompetitorInsightSection() {
  return (
    <section
      className="story-act"
      id="doi-chieu"
      aria-labelledby="landscape-title"
    >
      <div className="section-intro">
        <p className="act-label">{copy.competitorActLabel}</p>
        <h2 id="landscape-title">
          {copy.competitorTitleLine1}
          <br />
          {copy.competitorTitleLine2}
        </h2>
        <p className="story-intro">{copy.competitorIntro}</p>
      </div>

      <DefenseGapDiagram />

      <div className="context-layout">
        <div className="context-copy">
          <p className="act-label">{copy.insightLabel}</p>
          <h3>
            {copy.insightTitleLine1}
            <br />
            {copy.insightTitleLine2}
          </h3>
          <p>{copy.insightBody}</p>
          <div className="baseline-proof">
            <div>
              <strong>
                <AnimatedMetric
                  value={84.2}
                  decimals={1}
                  suffix="%"
                  locales="vi-VN"
                />
              </strong>
              <span>{copy.baselineRecallDesc}</span>
            </div>
            <div>
              <strong>
                <AnimatedMetric
                  value={5.71}
                  decimals={2}
                  suffix="%"
                  locales="vi-VN"
                />
              </strong>
              <span>{copy.baselineFalseDesc}</span>
            </div>
          </div>
          <p className="story-caption">{copy.baselineCaption}</p>
        </div>
        <IntentionDemo />
      </div>
    </section>
  );
}

export function ArchitectureProofSection({
  selfTestAvailable,
}: {
  selfTestAvailable: boolean;
}) {
  return (
    <section
      className="story-act"
      id="ky-thuat"
      aria-labelledby="engineering-title"
    >
      <div className="section-intro" id="cach-hoat-dong">
        <p className="act-label">{copy.archActLabel}</p>
        <h2 id="engineering-title">{copy.archTitle}</h2>
        <p className="story-intro">{copy.archSubtitle}</p>
      </div>

      <PipelineExplorer />

      <div className="proof-trust-grid" id="do-luong">
        <div className="proof-col">
          <LatencyComparisonChart />
          <details className="methodology">
            <summary>{vi.landing.phuongPhapDoNgoaiLeVaPhienBan}</summary>
            <ul className="methodology-list">
              {copy.methodologyBullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
        </div>

        <section
          id="quyen-rieng-tu"
          className="trust-contract"
          aria-labelledby="boundary-title"
        >
          <div className="trust-head">
            <h3 id="boundary-title">{vi.landing.camKetVePhamVi}</h3>
            <p className="story-caption">{vi.gateway.boundary}</p>
          </div>
          <div className="trust-columns">
            <div className="trust-do">
              <h4>
                <CheckCircle2 size={17} aria-hidden="true" />
                {vi.landing.callshieldLam}
              </h4>
              <ul>
                <li>{vi.landing.phanTichKhiDuDongThuanCoTheDung}</li>
                <li>{vi.landing.cloudSttNhanAmThanhCheMauPiiDuoc}</li>
                <li>{vi.landing.giaiThichBangTrichDanVaGoiYXac}</li>
                <li>{vi.landing.capNhatNhanDinhKhiCoBangChungMoi}</li>
              </ul>
            </div>
            <div className="trust-dont">
              <h4>
                <XCircle size={17} aria-hidden="true" />
                {vi.landing.callshieldKhongLam}
              </h4>
              <ul>
                <li>{vi.landing.khongPhatHienDeepfakeHayXacThucDanhTinh}</li>
                <li>{vi.landing.khongAmThamNgheCuocGoiDiDongHoac}</li>
                <li>{vi.landing.khongTuChanGiaoDichNganHang}</li>
                <li>{vi.landing.khongKetLuanAnToanKhiAiGianDoan}</li>
              </ul>
            </div>
          </div>
          <p className="degraded-example">
            <strong>{vi.landing.degradedPhanTichTamGianDoan}</strong>
            {vi.landing.chuaDuKetQuaDeDanhGiaTrangThai}
          </p>
        </section>
      </div>

      {selfTestAvailable && (
        <div className="mid-cta-banner">
          <div>
            <p className="mid-cta-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              {copy.midCtaEyebrow}
            </p>
            <h3>{copy.midCtaTitle}</h3>
          </div>
          <Button
            asChild
            className="min-h-12 shrink-0 gap-2 px-6 shadow-control"
          >
            <Link href="/self-test">
              {copy.midCtaAction}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}
    </section>
  );
}

export function BusinessRoadmapSection() {
  return (
    <section
      className="story-act"
      id="kinh-doanh"
      aria-labelledby="business-title"
    >
      <div className="section-intro">
        <p className="act-label">{copy.bizActLabel}</p>
        <h2 id="business-title">{businessEcosystem.title}</h2>
        <p className="story-intro">{businessEcosystem.disclaimer}</p>
      </div>

      <div className="business-layout">
        <BusinessEcosystemDiagram />
        <CostStructureChart />
      </div>

      <div className="roadmap-block" id="lo-trinh">
        <div className="roadmap-header">
          <div>
            <p className="act-label">{copy.roadmapEyebrow}</p>
            <h3>{copy.roadmapTitle}</h3>
          </div>
          <p className="story-caption">{copy.roadmapCaption}</p>
        </div>
        <RoadmapTimeline />
      </div>
    </section>
  );
}
