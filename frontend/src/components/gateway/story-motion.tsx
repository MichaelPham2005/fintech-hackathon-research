'use client';

import NumberFlow from '@number-flow/react';
import { MotionConfig, motion, useScroll, useSpring } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function StoryMotionRoot({ children }: { children: ReactNode }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="story-scroll-progress"
        style={{ scaleX }}
        aria-hidden="true"
      />
      {children}
    </MotionConfig>
  );
}

export function RevealBlock({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  if (typeof IntersectionObserver === 'undefined') {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.48, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

const staggerItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
  },
} as const;

export function StaggeredGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (typeof IntersectionObserver === 'undefined') {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.09, delayChildren: 0.06 },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggeredItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (typeof IntersectionObserver === 'undefined') {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div className={className} variants={staggerItemVariants}>
      {children}
    </motion.div>
  );
}

export function AnimatedMetric({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
  immediate = false,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  immediate?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(
    immediate || typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (visible || typeof IntersectionObserver === 'undefined') return;
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <span
      ref={ref}
      className={className}
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {prefix}
      <NumberFlow
        value={visible ? value : 0}
        format={{
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }}
        transformTiming={{
          duration: 750,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        spinTiming={{
          duration: 750,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      />
      {suffix}
    </span>
  );
}

const BAR_HEIGHTS = [0.45, 0.9, 0.6, 1, 0.5];

export function LiveWaveformBars() {
  return (
    <span className="story-waveform" aria-hidden="true">
      {BAR_HEIGHTS.map((peak, index) => (
        <motion.span
          key={index}
          className="story-waveform-bar"
          animate={{ scaleY: [0.35, peak, 0.4, peak * 0.85, 0.35] }}
          transition={{
            duration: 1.8,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: index * 0.14,
          }}
        />
      ))}
    </span>
  );
}
