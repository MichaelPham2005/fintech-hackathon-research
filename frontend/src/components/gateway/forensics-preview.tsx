'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { vi } from '@/i18n/vi';
import { Quote, ShieldAlert, ShieldCheck } from 'lucide-react';
import { LiveWaveformBars } from './story-motion';

const examples = vi.landing.examples;

export function ForensicsPreview() {
  const [activeTab, setActiveTab] = useState<string>(examples[0].id);
  return (
    <section
      className="forensic-panel"
      aria-label={vi.landing.minhHoaPhanTichHoiThoai}
    >
      <div className="forensic-heading">
        <LiveWaveformBars />
        <span>{vi.landing.hoiThoaiBangChungQuyetDinh}</span>
      </div>
      <p className="story-caption">
        {vi.landing.minhHoaTuongTacKhongPhaiKetQuaAi}
      </p>
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList
          aria-label={vi.landing.chonMinhHoaCuocGoi}
          className="mt-4 grid w-full grid-cols-2"
        >
          {examples.map((example) => (
            <TabsTrigger key={example.id} value={example.id}>
              {example.tab}
            </TabsTrigger>
          ))}
        </TabsList>
        {examples.map((example) => (
          <TabsContent key={example.id} value={example.id}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            >
              <div className="speaker-turn">
                <span>{vi.landing.nguoiGoiLuongRieng}</span>
                <p>
                  <mark>{example.sentence}</mark>
                </p>
              </div>
              <div className="speaker-turn protected-turn">
                <span>{vi.landing.banLuongRieng}</span>
                <p>{example.user}</p>
              </div>
              <div className="quote-tether" aria-hidden="true">
                <span className="quote-tether-pulse" />
              </div>
              <div className="grounded-quote">
                <span>
                  <Quote size={16} aria-hidden="true" />
                  {vi.landing.groundedQuoteSpan}
                </span>
                <blockquote>{example.sentence}</blockquote>
                <small>{vi.landing.trichNguyenVanTuLuongNguoiGoiOTren}</small>
              </div>
              <div
                className={`illustrative-verdict ${example.id === 'scam' ? 'is-critical' : 'is-neutral'}`}
              >
                {example.id === 'scam' ? (
                  <ShieldAlert size={20} aria-hidden="true" />
                ) : (
                  <ShieldCheck size={20} aria-hidden="true" />
                )}
                <div>
                  <strong>{example.result}</strong>
                  <p>{example.explanation}</p>
                </div>
              </div>
              <p className="policy-line">
                {vi.landing.quyTacMinhHoa + ' ' + example.policy}
              </p>
            </motion.div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

const intentions = vi.landing.intentions;

export function IntentionDemo() {
  const [activeIntent, setActiveIntent] = useState<string>(intentions[0].id);
  return (
    <div className="intention-demo">
      <Tabs value={activeIntent} onValueChange={setActiveIntent}>
        <TabsList
          aria-label={vi.landing.cungTuKhoaKhacYDinh}
          className="w-full"
        >
          {intentions.map((item) => (
            <TabsTrigger key={item.id} value={item.id}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {intentions.map((item) => (
          <TabsContent value={item.id} key={item.id}>
            <motion.div
              key={activeIntent}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            >
              <blockquote>
                {vi.landing.text}
                {item.before}
                <mark>{vi.landing.otp}</mark>
                {item.after}
                {vi.landing.text2}
              </blockquote>
              <p className="font-semibold">{item.result}</p>
              <p>{item.explanation}</p>
            </motion.div>
          </TabsContent>
        ))}
      </Tabs>
      <p className="story-caption">{vi.landing.viDuTinhDeGiaiThichNguCanhCa}</p>
    </div>
  );
}
