import { CheckCircle2, XCircle } from 'lucide-react';
import { IntentionDemo } from './forensics-preview';
import { PipelineExplorer } from './pipeline-explorer';
import { AnimatedMetric } from './story-motion';
import { MarketVisualSplit, ThreePrinciplesGrid } from './story-visuals';
import { references } from './story-data';
import { vi } from '@/i18n/vi';

export function SourceLink({ id }: { id: (typeof references)[number]['id'] }) {
  const source = references.find((item) => item.id === id)!;
  return (
    <a
      href={source.href}
      className="source-link"
      aria-label={`${id}: ${source.title}`}
    >
      {vi.landing.text3}
      {id}
      {vi.landing.text4}
    </a>
  );
}

export function MarketStory() {
  return (
    <section className="story-act" id="van-de" aria-labelledby="market-title">
      <p className="act-label">{vi.landing.hoi1KhoangTrongTruocGiaoDich}</p>
      <div className="story-split">
        <div>
          <h2 id="market-title">
            {vi.landing.viChuaMo}
            <br />
            {vi.landing.apLucDaBatDau}
          </h2>
          <p>{vi.landing.giaDanhCongAnTinNguoiThanCapCuu}</p>
        </div>
        <aside className="market-stat">
          <strong>
            <AnimatedMetric
              value={8}
              prefix={vi.landing.metric8NghinTy.slice(0, 1)}
              suffix={vi.landing.metric8NghinTy.slice(2)}
            />
          </strong>
          <p>
            {vi.landing.thietHaiLuaDaoTrucTuyenTaiVietNam}
            <SourceLink id="R1" />
          </p>
          <small>{vi.landing.trenCacKenhLuaDaoTrucTuyenKhongPhai}</small>
        </aside>
      </div>
      <div className="vector-grid">
        <div>
          <h3>{vi.landing.danhNghiaCoQuan}</h3>
          <p>
            {vi.landing.deDoaPhapLyYeuCauChuyenTien} <SourceLink id="R2" />
          </p>
        </div>
        <div>
          <h3>{vi.landing.nguoiThanCapCuu}</h3>
          <p>
            {vi.landing.tinTaiNanGiaGiucDongVienPhi} <SourceLink id="R3" />
          </p>
        </div>
        <div>
          <h3>{vi.landing.coHoiHocTap}</h3>
          <p>
            {vi.landing.yeuCauThanhToanHocPhiChuaXacMinh} <SourceLink id="R4" />
          </p>
        </div>
        <div>
          <h3>{vi.landing.chiemMaXacThuc}</h3>
          <p>
            {vi.landing.muonCoXacMinhDeLayOtpMatKhau} <SourceLink id="R2" />
          </p>
        </div>
      </div>
      <div className="transfer-gap">
        <h3>{vi.landing.transferTimelineGap}</h3>
        <p className="story-caption">
          {vi.landing.hanhTrinhKhaiNiemCacLopBaoVeTai}
        </p>
        <ol>
          <li>
            <span>{vi.landing.metric1}</span>
            {vi.landing.cuocGoiDen}
          </li>
          <li className="intervention">
            <span>{vi.landing.metric2}</span>
            {vi.landing.apLucYeuCauTien}
            <strong>{vi.landing.coHoiCanThiepCuaCallshield}</strong>
          </li>
          <li>
            <span>{vi.landing.metric3}</span>
            {vi.landing.moViNganHang}
          </li>
          <li>
            <span>{vi.landing.metric4}</span>
            {vi.landing.xacNhanChuyenTien}
          </li>
        </ol>
        <p>{vi.landing.cuocTroChuyenBenNgoaiUngDungThanhToan}</p>
      </div>
      <div className="people-grid" aria-label={vi.landing.cacNhomNhuCauMinhHoa}>
        <p>
          <strong>{vi.landing.phuHuynhLoLang}</strong>
          {vi.landing.canThoiGianGoiLaiChoNguoiThan}
        </p>
        <p>
          <strong>{vi.landing.nguoiTimCoHoi}</strong>
          {vi.landing.canKiemChungKhoanPhiVaHanChot}
        </p>
        <p>
          <strong>{vi.landing.toChucHopPhap}</strong>
          {vi.landing.canLoiNhacBaoMatDuocHieuDung}
        </p>
      </div>
      <p className="story-caption">
        {vi.landing.cacHinhMauNhuCauKhongPhaiNguoiTham}
      </p>
      <div className="context-layout">
        <div>
          <h3>
            {vi.landing.cungTuKhoa}
            <br />
            {vi.landing.khacYDinh}
          </h3>
          <p>{vi.landing.motBoLocThayOtpMotHeThongBao}</p>
          <div className="baseline-proof">
            <p>
              <strong>
                <AnimatedMetric value={84.2} decimals={1} suffix="%" />
              </strong>
              {vi.landing.criticalRecall1619}
            </p>
            <p>
              <strong>
                <AnimatedMetric value={5.71} decimals={2} suffix="%" />
              </strong>
              {vi.landing.falseCritical235}
            </p>
          </div>
          <p className="story-caption">
            {vi.landing.baselineRulesOnlyTren60HoiThoaiTongHop}
          </p>
        </div>
        <IntentionDemo />
      </div>
      <MarketVisualSplit />
      <ThreePrinciplesGrid />
    </section>
  );
}

const approaches = vi.landing.approaches;

export function LandscapeStory() {
  return (
    <section
      className="story-act"
      id="doi-chieu"
      aria-labelledby="landscape-title"
    >
      <p className="act-label">{vi.landing.hoi2MotLopBaoVeBoSung}</p>
      <h2 id="landscape-title">
        {vi.landing.moiLopNhinThay}
        <br />
        {vi.landing.motPhanCauChuyen}
      </h2>
      <p className="story-intro">
        {vi.landing.callerIdCongDongVaAiHoiThoaiDeu}
      </p>
      <div className="comparison-table">
        <table>
          <caption>{vi.landing.soSanhHuongKienTrucKhongPhaiKiemThu}</caption>
          <thead>
            <tr>
              <th scope="col">{vi.landing.cachTiepCan}</th>
              <th scope="col">{vi.landing.theManh}</th>
              <th scope="col">{vi.landing.phamViCanHieu}</th>
            </tr>
          </thead>
          <tbody>
            {approaches.map(([name, strength, boundary]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{strength}</td>
                <td>{boundary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="reference-cards">
        <article>
          <h3>
            {vi.landing.truecaller}
            <SourceLink id="R5" />
          </h3>
          <p>{vi.landing.danhSachSpamDuaTrenBaoCaoCongDong}</p>
        </article>
        <article>
          <h3>
            {vi.landing.ntrust}
            <SourceLink id="R6" />
          </h3>
          <p>{vi.landing.ungDungCuaHiepHoiAnNinhMangQuoc}</p>
        </article>
        <article>
          <h3>
            {vi.landing.googlePixel}
            <SourceLink id="R7" />
          </h3>
          <p>{vi.landing.scamDetectionCanhBaoTrongCuocGoiXuLy}</p>
        </article>
      </div>
    </section>
  );
}

export function EngineeringStory() {
  return (
    <section
      className="story-act"
      id="ky-thuat"
      aria-labelledby="engineering-title"
    >
      <p className="act-label">{vi.landing.hoi3HieuBangAiCanThiepBangQuy}</p>
      <div className="engineering-band">
        <div id="cach-hoat-dong">
          <h2 id="engineering-title" lang="en">
            {vi.landing.aiUnderstands}
            <br />
            {vi.landing.rulesGovern}
          </h2>
          <p>{vi.landing.aiDienGiaiValidatorKiemTraPolicyQuyetDinh}</p>
        </div>
        <PipelineExplorer />
      </div>
      <div className="proof-layout" id="do-luong">
        <div>
          <h3>
            {vi.landing.doDuocGi}
            <br />
            {vi.landing.noiDungDieuDo}
          </h3>
          <p>{vi.landing.ketQuaFeasibilityNgay29112026MauKiem}</p>
        </div>
        <div className="proof-grid">
          <p>
            <strong>
              <AnimatedMetric value={1.58} decimals={2} suffix=" s" />
            </strong>
            {vi.landing.medianT0T3MucTieu30S}
          </p>
          <p>
            <strong>
              <AnimatedMetric value={6} suffix="/6" />
            </strong>
            {vi.landing.quyetDinhDung4Critical2Benign}
          </p>
          <p>
            <strong>
              <AnimatedMetric value={11} suffix="/11" />
            </strong>
            {vi.landing.robustnessChecks0FalseSafeTrongSuite}
          </p>
          <p>
            <strong>
              <AnimatedMetric value={100} suffix="%" />
            </strong>
            {vi.landing.trichDanKhopNguyenVanTrongCauHinhDa}
          </p>
        </div>
      </div>
      <details className="methodology">
        <summary>{vi.landing.phuongPhapDoNgoaiLeVaPhienBan}</summary>
        <div>
          <p>
            {vi.landing.nguonFeasibilityTestsTestSummaryMdVaReportsFeasibility}
          </p>
          <p>{vi.landing.e2eT0T3Median15788MsBon}</p>
          <p>{vi.landing.sttP501437MsLaDoTreHoan}</p>
          <p>{vi.landing.reportCuDeCapTimeout2100MsCau}</p>
        </div>
      </details>
      <section
        id="quyen-rieng-tu"
        className="trust-contract"
        aria-labelledby="boundary-title"
      >
        <h3 id="boundary-title">{vi.landing.camKetVePhamVi}</h3>
        <p>{vi.gateway.boundary}</p>
        <div className="story-split">
          <div className="trust-do">
            <h4>
              <CheckCircle2 size={18} aria-hidden="true" />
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
              <XCircle size={18} aria-hidden="true" />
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
      <div className="integration-layout">
        <div>
          <h3>
            {vi.landing.motDiemDung}
            <br />
            {vi.landing.truocKhiChuyenTien}
          </h3>
          <p>{vi.landing.huongTichHopFintechDeXuatPhongGoiOpt}</p>
        </div>
        <aside className="cost-note">
          <strong>{vi.landing.metric0033800382}</strong>
          <p>{vi.landing.uocTinhChoMotPhutDuocBaoVe}</p>
          <details>
            <summary>{vi.landing.giaDinhChiPhi}</summary>
            <p>{vi.landing.reportCompactV200320SttHaiLuong0}</p>
          </details>
        </aside>
      </div>
    </section>
  );
}
