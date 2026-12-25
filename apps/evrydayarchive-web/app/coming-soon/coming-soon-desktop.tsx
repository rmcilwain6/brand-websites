import { RotatingText } from './rotating-text';
import { GalleryRow } from './gallery-row';

// Plain <img> — Next.js <Image> does not serve SVGs without unoptimized={true}.
const LogoAsset = ({ style }: { style?: React.CSSProperties }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/logo/horizontal.svg" alt="Evryday Archive Co." style={style} />
);

export function ComingSoonDesktop() {
  return (
    <div className="hidden h-full lg:grid" style={{ gridTemplateColumns: '33.33% 66.67%' }}>
      {/* Left panel: logo top, date + rotating text vertically centred */}
      <div
        className="flex h-full flex-col py-16"
        style={{
          paddingLeft: 'clamp(3rem, 7vw, 7rem)',
          paddingRight: 'clamp(1.5rem, 3vw, 3rem)'
        }}
      >
        <div className="animate-fade-in" style={{ animationDuration: '600ms' }}>
          <LogoAsset style={{ width: 'clamp(160px, 14vw, 260px)' }} />
        </div>

        <div className="my-auto">
          {/* Accent bar + label — slides in from left like a placard being placed */}
          <div
            className="animate-slide-from-left"
            style={{ animationDelay: '300ms', animationDuration: '550ms' }}
          >
            <div className="mb-3 h-0.5 w-8 bg-accent" />
            <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-ink-faint">
              Opening Soon
            </p>
          </div>

          {/* Date — stamps in, settles into place */}
          <p
            className="mb-3 animate-stamp-in font-semibold leading-none tracking-tight text-ink"
            style={{
              fontSize: 'clamp(2.2rem, 4.5vw, 5rem)',
              animationDelay: '700ms',
              animationDuration: '550ms'
            }}
          >
            March
            <br />
            31st.
          </p>

          {/* Rotating text — fades up after the date lands */}
          <div
            className="animate-fade-up"
            style={{ animationDelay: '1100ms', animationDuration: '450ms' }}
          >
            <RotatingText />
          </div>
        </div>
      </div>

      {/* Right panel: starts at canvas colour, warms to sun over the full
          animation — like gallery lights slowly heating up. */}
      <div className="animate-gallery-warm relative h-full overflow-hidden">
        <GalleryRow />
      </div>
    </div>
  );
}
