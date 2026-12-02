import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getGatewayHealth, type ModeHealth } from '@/domain/shared/gateway';
import type { FeatureFlags } from '@/domain/shared/navigation';
import { vi } from '@/i18n/vi';
import { ProductModeCard } from './product-mode-card';
import { ForensicsPreview } from './forensics-preview';
import {
  EngineeringStory,
  LandscapeStory,
  MarketStory,
} from './story-sections';
import {
  AnimatedMetric,
  RevealBlock,
  StaggeredGroup,
  StaggeredItem,
  StoryMotionRoot,
} from './story-motion';
import { StoryNodeFlow } from './story-visuals';
import { labGroups, references } from './story-data';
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
              <p>{vi.landing.callshieldChiRaCauNoiDangChuYGiai}</p>
            </StaggeredItem>
            <StaggeredItem>
              <div className="hero-actions">
                {selfTestAvailable ? (
                  <Button asChild className="min-h-12">
                    <Link href="/self-test">{vi.gateway.selfTest.cta}</Link>
                  </Button>
                ) : (
                  <Button disabled>
                    {flags.selfTest
                      ? vi.serviceHealth.unavailable
                      : vi.gateway.comingSoon}
                  </Button>
                )}
                {liveAvailable && (
                  <Button asChild variant="outline" className="min-h-12">
                    <Link href="/live">{vi.landing.goiThuTrenHaiThietBi}</Link>
                  </Button>
                )}
              </div>
            </StaggeredItem>
            <StaggeredItem>
              <p className="story-caption">
                {vi.landing.metric8TinhHuongDungMicKhiThuTrucTiep}
              </p>
            </StaggeredItem>
          </StaggeredGroup>
          <ForensicsPreview />
        </section>
        <div
          className="telemetry-strip"
          aria-label={vi.landing.ketQuaFeasibilityCoKiemSoat}
        >
          <p>
            <strong>
              <AnimatedMetric value={1.58} decimals={2} suffix=" s" immediate />
            </strong>
            {vi.landing.medianE2eMucTieu30S}
          </p>
          <p>
            <strong>
              <AnimatedMetric value={6} suffix="/6" immediate />
            </strong>
            {vi.landing.quyetDinhTrenAmThanhLive}
          </p>
          <p>
            <strong>
              <AnimatedMetric value={100} suffix="%" immediate />
            </strong>
            {vi.landing.trichDanKhopNguyenVan}
          </p>
          <p>
            <strong>{vi.landing.metric00340038}</strong>
            {vi.landing.uocTinhPhutBaoVe}
          </p>
        </div>
        <p className="telemetry-disclosure">
          {vi.landing.benchmarkLichSu29112026KhongPhaiDo}
        </p>
        <StoryNodeFlow />
        <RevealBlock>
          <MarketStory />
        </RevealBlock>
        <RevealBlock>
          <LandscapeStory />
        </RevealBlock>
        <RevealBlock>
          <EngineeringStory />
        </RevealBlock>
        <RevealBlock>
          <section
            className="story-act challenge-lab"
            id="trai-nghiem"
            aria-labelledby="lab-title"
          >
            <p className="act-label">{vi.landing.hoi4LiveChallengeLab}</p>
            <h2 id="lab-title">
              {vi.landing.dungChiDoc}
              <br />
              {vi.landing.hayThuThachHeThong}
            </h2>
            <p className="story-intro">
              {vi.landing.thuCaKhaNangCanhBaoLanKhaNang}
            </p>
            <ol
              className="judge-path"
              aria-label={vi.landing.loTrinhThuChoGiamKhao}
            >
              <li>
                <strong>{vi.landing.metric1ThuApLuc}</strong>
                {vi.landing.giaDanhCongAnTimTrichDanDanToi}
              </li>
              <li>
                <strong>{vi.landing.metric2ThuNguCanh}</strong>
                {vi.landing.loiNhacOtpXemHeThongXuLyPhu}
              </li>
              <li>
                <strong>{vi.landing.metric3ThuSuCo}</strong>
                {vi.landing.aiGianDoanKiemTraThongBaoVaGioi}
              </li>
            </ol>
            {labGroups.map((group) => (
              <div className={`lab-group ${group.kind}`} key={group.kind}>
                <h3>{group.title}</h3>
                <div className="scenario-links">
                  {group.scenarios.map((scenario) => {
                    const copy = vi.lab.scenarios[scenario.id];
                    return selfTestAvailable ? (
                      <Link
                        prefetch={false}
                        key={scenario.id}
                        href={`/self-test/${scenario.id}`}
                      >
                        <h4>
                          {copy.title}
                          <ArrowUpRight aria-hidden="true" size={18} />
                        </h4>
                        <p>{scenario.watch}</p>
                      </Link>
                    ) : (
                      <div key={scenario.id} className="scenario-disabled">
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
                actionLabel="Mở thư viện 8 tình huống"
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
                  <a href={source.href}>
                    {vi.landing.text3 +
                      source.id +
                      vi.landing.text4 +
                      ' ' +
                      source.title}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p>{vi.landing.banGiuQuyenQuyetDinhCallshieldGiupBanCo}</p>
          </section>
        </RevealBlock>
      </div>
    </StoryMotionRoot>
  );
}
