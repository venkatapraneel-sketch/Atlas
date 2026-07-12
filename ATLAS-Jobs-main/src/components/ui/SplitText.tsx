import { useRef, useEffect, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number; // delay in ms between elements
  duration?: number;
  ease?: string;
  splitType?: 'chars' | 'words' | 'lines' | string;
  from?: any;
  to?: any;
  threshold?: number;
  rootMargin?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify' | string;
  tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div' | string;
  onLetterAnimationComplete?: () => void;
}

export default function SplitText({
  text,
  className = '',
  delay = 50,
  duration = 1.25,
  ease = 'power3.out',
  splitType = 'chars',
  from = { opacity: 0, y: 40 },
  to = { opacity: 1, y: 0 },
  threshold = 0.1,
  rootMargin = '-100px',
  textAlign = 'center',
  tag = 'p',
  onLetterAnimationComplete
}: SplitTextProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    const handleLoad = () => {
      setFontsLoaded(true);
      setTimeout(() => {
        ScrollTrigger.refresh();
      }, 150);
    };
    if (document.fonts.status === 'loaded') {
      handleLoad();
    } else {
      document.fonts.ready.then(handleLoad);
    }
  }, []);

  useGSAP(
    () => {
      if (!ref.current || !text || !fontsLoaded) return;
      const el = ref.current;

      // Select matching targets based on splitType
      const isWord = splitType.includes('words');
      const targets = el.querySelectorAll(isWord ? '.split-word' : '.split-char');
      if (!targets.length) return;

      const startPct = (1 - threshold) * 100;
      const marginMatch = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin);
      const marginValue = marginMatch ? parseFloat(marginMatch[1]) : 0;
      const marginUnit = marginMatch ? marginMatch[2] || 'px' : 'px';
      const sign =
        marginValue === 0
          ? ''
          : marginValue < 0
            ? `-=${Math.abs(marginValue)}${marginUnit}`
            : `+=${marginValue}${marginUnit}`;
      const start = `top ${startPct}%${sign}`;

      // Set initial states to avoid flashes on render
      gsap.set(targets, { ...from });

      const tween = gsap.fromTo(
        targets,
        { ...from },
        {
          ...to,
          duration,
          ease,
          stagger: delay / 1000,
          scrollTrigger: {
            trigger: el,
            start,
            // Play on entering, reverse on leaving, play again on entering back
            toggleActions: "play reverse play reverse",
            fastScrollEnd: true,
            anticipatePin: 0.4
          },
          onComplete: () => {
            onLetterAnimationComplete?.();
          },
          willChange: 'transform, opacity',
          force3D: true
        }
      );

      return () => {
        tween.kill();
        ScrollTrigger.getAll().forEach(st => {
          if (st.trigger === el) st.kill();
        });
      };
    },
    {
      dependencies: [
        text,
        delay,
        duration,
        ease,
        splitType,
        JSON.stringify(from),
        JSON.stringify(to),
        threshold,
        rootMargin,
        fontsLoaded
      ],
      scope: ref
    }
  );

  const Tag = (tag || 'p') as any;

  // Split text helper
  const words = text.split(' ');

  return (
    <Tag
      ref={ref}
      className={`split-parent ${className}`}
      style={{
        textAlign: textAlign as any,
        overflow: 'hidden',
        display: 'inline-block',
        whiteSpace: 'normal',
        wordWrap: 'break-word',
        willChange: 'transform, opacity'
      }}
    >
      {splitType.includes('words') ? (
        words.map((word, wIdx) => (
          <span
            key={wIdx}
            className="split-word inline-block mr-[0.25em] last:mr-0 will-change-[transform,opacity]"
          >
            {word}
          </span>
        ))
      ) : (
        words.map((word, wIdx) => (
          <span key={wIdx} className="inline-block no-wrap mr-[0.25em] last:mr-0">
            {word.split('').map((char, cIdx) => (
              <span
                key={cIdx}
                className="split-char inline-block will-change-[transform,opacity]"
              >
                {char}
              </span>
            ))}
          </span>
        ))
      )}
    </Tag>
  );
}
