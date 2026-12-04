import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getGatewayHealth, type ModeHealth } from '@/domain/shared/gateway';
import type { FeatureFlags } from '@/domain/shared/navigation';
import { vi } from '@/i18n/vi';
import { ForensicsPreview } from './forensics-preview';
import { ProductModeCard } from './product-mode-card';
import {
  judgeRecommendedMap,
  labGroups,
  references,
  scenarioCategoryMap,
} from './story-data';
import {
  RevealBlock,
  StaggeredGroup,
  StaggeredItem,
  StoryMotionRoot,
} from './story-motion';
import {
  ArchitectureProofSection,
  BusinessRoadmapSection,
  CompetitorInsightSection,
  ProblemMarketSection,
} from './story-sections';
import './story.css';

export function ProductGateway({
  flags,
  health,
}: {
  flags: FeatureFlags;
  health: ModeHealth;
}) {
  const overallHealth = getGatewayHealth(flags, health);
  const selfTestAvailable = flags.selfTest && health.selfTest !== 'unavailable';
  const liveAvailable = flags.liveTest && health.liveTest !== 'unavailable';

  return (
    <StoryMotionRoot>
      <div className="callshield-story">
        {(overallHealth === 'degraded' || overallHealth === 'unavailable') && (
          <Alert role="status" aria-live="polite">
            <AlertTitle>{vi.serviceHealth[overallHealth]}</AlertTitle>
            <AlertDescription>
              {overallHealth === 'degraded'
                ? vi.gateway.degradedNotice
                : vi.gateway.unavailableNotice}
            </AlertDescription>
          </Alert>
        )}

        <section className="story-hero" aria-labelledby="gateway-title">
          <StaggeredGroup className="hero-narrative">
            <StaggeredItem>
              <p className="hackathon-note">
                <Sparkles size={14} aria-hidden="true" />
                {vi.landing.momoFintechHackathon2026}
              </p>
            </StaggeredItem>
            <StaggeredItem>
              <h1 id="gateway-title" lang="en">
                {vi.landing.beforeMoneyMovesWordsDo}
              </h1>
            </StaggeredItem>
            <StaggeredItem>
              <p className="hero-lead">
                {vi.landing.nhanRaThaoTungTaiChinhNgayTrongHoi}
              </p>
            </StaggeredItem>
            <StaggeredItem>
              <p className="hero-body">
                {vi.landing.callshieldChiRaCauNoiDangChuYGiai}
              </p>
            </StaggeredItem>
            <StaggeredItem>
              <div className="hero-actions">
                {selfTestAvailable ? (
                  <Button
                    asChild
                    className="min-h-12 gap-2 px-6 shadow-control"
                  >
                    <Link href="/self-test">
                      {vi.gateway.selfTest.cta}
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button disabled>
                    {flags.selfTest
                      ? vi.serviceHealth.unavailable
                      : vi.gateway.comingSoon}
                  </Button>
                )}
                {liveAvailable && (
                  <Button asChild variant="outline" className="min-h-12 px-5">
                    <Link href="/live">{vi.landing.goiThuTrenHaiThietBi}</Link>
                  </Button>
                )}
              </div>
            </StaggeredItem>
            <StaggeredItem>
              <p className="story-caption hero-meta">
                {vi.landing.metric8TinhHuongDungMicKhiThuTrucTiep}
              </p>
            </StaggeredItem>
          </StaggeredGroup>

          <ForensicsPreview />
        </section>

        <RevealBlock>
          <ProblemMarketSection />
        </RevealBlock>

        <RevealBlock>
          <CompetitorInsightSection />
        </RevealBlock>

        <RevealBlock>
          <ArchitectureProofSection selfTestAvailable={selfTestAvailable} />
        </RevealBlock>

        <RevealBlock>
          <BusinessRoadmapSection />
        </RevealBlock>

        <RevealBlock>
          <section
            className="story-act challenge-lab"
            id="trai-nghiem"
            aria-labelledby="lab-title"
          >
            <div className="lab-header">
              <div>
                <p className="act-label">{vi.landing.redesign.labActLabel}</p>
                <h2 id="lab-title">
                  {vi.landing.dungChiDoc}
                  <br />
                  {vi.landing.hayThuThachHeThong}
                </h2>
              </div>
              <p className="story-intro">
                {vi.landing.redesign.labIntroBefore}
                <strong>{vi.landing.redesign.labIntroBold}</strong>
                {vi.landing.redesign.labIntroAfter}
              </p>
            </div>

            {labGroups.map((group) => (
              <div className={`lab-group ${group.kind}`} key={group.kind}>
                <h3>{group.title}</h3>
                <div className="scenario-links">
                  {group.scenarios.map((scenario) => {
                    const copy = vi.lab.scenarios[scenario.id];
                    const judgeBadge = judgeRecommendedMap[scenario.id];
                    const categoryLabel = scenarioCategoryMap[scenario.id];
                    return selfTestAvailable ? (
                      <Link
                        prefetch={false}
                        key={scenario.id}
                        href={`/self-test/${scenario.id}`}
                        className={judgeBadge ? 'is-recommended' : undefined}
                      >
                        <span
                          className={
                            judgeBadge ? 'judge-chip' : 'judge-chip is-muted'
                          }
                        >
                          {judgeBadge ?? categoryLabel}
                        </span>
                        <h4>
                          {copy.title}
                          <ArrowUpRight aria-hidden="true" size={18} />
                        </h4>
                        <p>{scenario.watch}</p>
                      </Link>
                    ) : (
                      <div key={scenario.id} className="scenario-disabled">
                        <span className="judge-chip is-muted">
                          {judgeBadge ?? categoryLabel}
                        </span>
                        <h4>{copy.title}</h4>
                        <p>{scenario.watch}</p>
                        <small>
                          {flags.selfTest
                            ? vi.serviceHealth.unavailable
                            : vi.gateway.comingSoon}
                        </small>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="lab-modes">
              <ProductModeCard
                mode="selfTest"
                enabled={flags.selfTest}
                health={health.selfTest}
                actionLabel={vi.landing.redesign.openAllScenarios}
              />
              <div className="space-y-5">
                <ProductModeCard
                  mode="liveTest"
                  enabled={flags.liveTest}
                  health={health.liveTest}
                />
                <ProductModeCard
                  mode="demoStage"
                  enabled={flags.demoStage}
                  health={health.demoStage}
                />
              </div>
            </div>
          </section>

          <section className="story-sources" aria-labelledby="sources-title">
            <h2 id="sources-title">{vi.landing.nguonDeKiemChung}</h2>
            <p className="story-caption">
              {vi.landing.nguonCongKhaiKiemTraNgay02122026}
            </p>
            <ul>
              {references.map((source) => (
                <li key={source.id}>
                  <a href={source.href} target="_blank" rel="noreferrer">
                    {`${vi.landing.redesign.openBracket}${source.id}${vi.landing.redesign.closeBracket} ${source.title}`}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="closing-line">
              {vi.landing.banGiuQuyenQuyetDinhCallshieldGiupBanCo}
            </p>
          </section>
        </RevealBlock>
      </div>
    </StoryMotionRoot>
  );
}
